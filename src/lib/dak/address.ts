import { prisma } from "../prisma";
import { applicantFromPayload, caseStatus, DakTransitionError } from "./cases";
import { sendDakAddressReminderEmail } from "./emails";
import { notifyDakReviewers, siteUrl } from "./notify";
import {
  addDays,
  berlinToday,
  DAK_ADDRESS_CLOSED_STATUSES,
  DAK_ADDRESS_FIRST_REMINDER_DAYS,
  DAK_ADDRESS_MAX_REMINDERS,
  dueReminderIndex,
  homeAddressIsGerman,
  isValidArrivalDate,
} from "./addressState";
import type { DakStatus } from "./statuses";

/** German address reminder: database and email side. Rules and dates are in ./addressState. */
const CLOSED = DAK_ADDRESS_CLOSED_STATUSES;

/* -------------------------------------------------------------------------- */
/*                                  REVIEWER                                  */
/* -------------------------------------------------------------------------- */

/** Reviewer sets (or clears) the arrival / study start date from the university letter. */
export async function setDakArrivalDate(
  caseNumber: string,
  arrivalDate: string | null,
  reviewer: { id: string; name: string },
) {
  if (arrivalDate !== null && !isValidArrivalDate(arrivalDate)) {
    throw new DakTransitionError("Please enter a valid date.", 400);
  }
  const item = await prisma.dakCase.findUnique({ where: { caseNumber }, select: { id: true, status: true, arrivalDate: true } });
  if (!item) throw new DakTransitionError("Application not found", 404);
  if (CLOSED.includes(caseStatus(item.status))) {
    throw new DakTransitionError("This application is closed.");
  }
  if (item.arrivalDate === arrivalDate) return;

  await prisma.dakCase.update({
    where: { id: item.id },
    data: {
      arrivalDate,
      events: {
        create: {
          event: arrivalDate ? "Arrival date set" : "Arrival date removed",
          note: arrivalDate ? `Arrival / study start: ${arrivalDate}` : null,
          actorType: "reviewer",
          actorName: reviewer.name,
          actorId: reviewer.id,
        },
      },
    },
  });
}

/* -------------------------------------------------------------------------- */
/*                                  CUSTOMER                                  */
/* -------------------------------------------------------------------------- */

const clean = (value: unknown, max: number) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export function validateGermanAddress(input: { street?: unknown; postalCode?: unknown; city?: unknown }) {
  const address = { street: clean(input.street, 120), postalCode: clean(input.postalCode, 10), city: clean(input.city, 80) };
  if (!address.street || !/\d/.test(address.street)) return { error: "Please enter your street and house number." };
  if (!/^\d{5}$/.test(address.postalCode)) return { error: "Please enter the 5-digit German postal code." };
  if (!address.city) return { error: "Please enter your city." };
  return { address };
}

/** Customer adds (or corrects) their German address from the dashboard. */
export async function saveDakGermanAddress(
  caseItem: { id: string; caseNumber: string; status: DakStatus; customerName: string },
  address: { street: string; postalCode: string; city: string },
) {
  if (CLOSED.includes(caseItem.status)) throw new DakTransitionError("This application is closed.");

  const before = await prisma.dakCase.findUnique({ where: { id: caseItem.id }, select: { germanAddressAt: true } });
  await prisma.dakCase.update({
    where: { id: caseItem.id },
    data: {
      germanStreet: address.street,
      germanPostalCode: address.postalCode,
      germanCity: address.city,
      germanAddressAt: new Date(),
      events: {
        create: {
          event: before?.germanAddressAt ? "Customer updated German address" : "Customer added German address",
          note: "From dashboard",
          actorType: "customer",
          actorName: caseItem.customerName,
        },
      },
    },
  });

  await notifyDakReviewers({ kind: "address_updated", caseNumber: caseItem.caseNumber, applicantName: caseItem.customerName });
}

/* -------------------------------------------------------------------------- */
/*                                 DAILY JOB                                  */
/* -------------------------------------------------------------------------- */

/** Sends the German address reminders that are due. Called once a day. */
export async function sendDueDakAddressReminders({ limit = 100 } = {}) {
  const today = berlinToday();
  const cases = await prisma.dakCase.findMany({
    where: {
      arrivalDate: { not: null, lte: addDays(today, -DAK_ADDRESS_FIRST_REMINDER_DAYS) },
      germanAddressAt: null,
      addressRemindersSent: { lt: DAK_ADDRESS_MAX_REMINDERS },
      status: { notIn: CLOSED },
    },
    select: {
      id: true,
      caseNumber: true,
      status: true,
      arrivalDate: true,
      addressRemindersSent: true,
      insuranceApplication: { select: { payload: true } },
    },
    orderBy: { arrivalDate: "asc" },
    take: limit,
  });

  // Same switch as lib/dak/customer (not imported: customer.ts imports this file).
  const dashboardUrl = process.env.DAK_CUSTOMER_PORTAL === "true" ? `${siteUrl()}/dashboard` : undefined;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const item of cases) {
    const applicant = applicantFromPayload(item.insuranceApplication.payload);
    const slot = item.arrivalDate ? dueReminderIndex(item.arrivalDate, item.addressRemindersSent, today) : null;
    if (slot === null || !applicant.email || homeAddressIsGerman(applicant.country)) {
      skipped += 1;
      continue;
    }

    // Claim the reminder first, so two runs never email the same customer twice.
    const claimed = await prisma.dakCase.updateMany({
      where: { id: item.id, addressRemindersSent: item.addressRemindersSent, germanAddressAt: null },
      data: { addressRemindersSent: slot + 1, addressReminderSentAt: new Date() },
    });
    if (claimed.count !== 1) {
      skipped += 1;
      continue;
    }

    try {
      await sendDakAddressReminderEmail(
        { email: applicant.email, name: applicant.name, caseNumber: item.caseNumber },
        { arrivalDate: item.arrivalDate as string, reminder: slot + 1, of: DAK_ADDRESS_MAX_REMINDERS },
        dashboardUrl,
      );
      await prisma.dakEvent.create({
        data: {
          caseId: item.id,
          event: "German address reminder sent",
          note: `Reminder ${slot + 1} of ${DAK_ADDRESS_MAX_REMINDERS}`,
          actorType: "system",
          actorName: "System",
        },
      });
      sent += 1;
    } catch (error) {
      // Give the reminder back, so tomorrow's run tries again.
      await prisma.dakCase.updateMany({
        where: { id: item.id, addressRemindersSent: slot + 1 },
        data: { addressRemindersSent: item.addressRemindersSent },
      });
      console.error("DAK ADDRESS REMINDER FAILED:", item.caseNumber, error);
      failed += 1;
    }
  }

  return { checked: cases.length, sent, skipped, failed };
}
