import { Prisma } from "@prisma/client";
import { Resend } from "resend";

import { getTkEnvironment, getTkMembershipStatus, TkApiError, type TkStatusEntry } from "@/app/providers/tkApi/client";
import { prisma } from "../prisma";

/**
 * TK STATUS AFTER SUBMISSION
 *
 * TK's /status operation tells us, per antragId, the membership status
 * (Offen / InBearbeitung / Mitglied / Storniert), the commission status
 * (Offen / ZahlungVorbereitet / Storniert) and open actions such as
 * "UploadPassbild". A daily job (and the admin "Check now" button) stores
 * the answer in payload.tkStatus, keeps the commission in line and tells
 * the customer when they became a member or TK needs something from them.
 */

export const tkStatusSyncEnabled = () => process.env.TK_STATUS_SYNC === "true";

/** Customers and admins can send documents to TK (/dokumenteNachreichen). */
export const tkDocumentUploadEnabled = () => process.env.TK_DOCUMENT_UPLOAD === "true";

const PUBLIC_PRODUCT = "Public Health Insurance";
const BATCH = 10; // TK accepts at most 10 antragIds per request
const MAX_AGE_DAYS = 365;
const HISTORY_LIMIT = 20;

export const TK_MEMBER_STATUS_LABEL: Record<string, string> = {
  Offen: "Submitted to TK",
  InBearbeitung: "In process at TK",
  Mitglied: "TK member",
  Storniert: "Cancelled",
};

/** Admin list status once TK has answered (Offen keeps our own "Submitted"). */
export const TK_ROW_STATUS: Record<string, string> = {
  InBearbeitung: "In process",
  Mitglied: "Active",
  Storniert: "Cancelled",
};

/** Row status from a TK application's payload, or null while TK has not answered (or is still "Offen"). */
export function tkRowStatus(payload: unknown): string | null {
  const status = (payload as { tkStatus?: { mitgliedsStatus?: string } } | null)?.tkStatus?.mitgliedsStatus;
  return (status && TK_ROW_STATUS[status]) || null;
}

/** TK's commission status (what TK pays InsurBe) in English. */
export const TK_COMMISSION_STATUS_LABEL: Record<string, string> = {
  Offen: "Open",
  ZahlungVorbereitet: "Payment prepared",
  Ausgezahlt: "Paid out",
  Storniert: "Cancelled",
};

/** Customer-facing text for TK actions; unknown actions are only shown to admins. */
export const TK_ACTION_TEXT: Record<string, string> = {
  UploadPassbild: "TK needs a passport photo for your health insurance card.",
  KVdSPruefung: "TK is checking your student health insurance details.",
};

/** Actions where the customer has to do something (these trigger an email). */
const CUSTOMER_ACTIONS = new Set(["UploadPassbild"]);

const FINAL = new Set(["Mitglied", "Storniert"]);

export type TkStatus = {
  mitgliedsStatus: string;
  verguetungsStatus: string;
  aktionen: { aktion: string; erstellDatum: string }[];
  checkedAt: string;
  changedAt: string;
  history: { mitgliedsStatus: string; verguetungsStatus: string; at: string }[];
};

type TkPayload = {
  personal?: { email?: string; firstName?: string; lastName?: string };
  tkApi?: { antragId?: string | null; environment?: string };
  tkStatus?: TkStatus;
};

export const isTkStatusFinal = (status?: TkStatus | null) => !!status && FINAL.has(status.mitgliedsStatus);

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Asks TK for the status of open applications and stores it.
 * `ids` limits the run to these InsuranceApplication ids (admin "Check now").
 */
export async function syncTkStatuses(options: { ids?: string[] } = {}) {
  const environment = getTkEnvironment();
  const since = new Date(Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000);

  const rows = await prisma.insuranceApplication.findMany({
    where: {
      provider: "TK",
      status: "SUBMITTED",
      ...(options.ids ? { id: { in: options.ids } } : { createdAt: { gte: since } }),
    },
    select: { id: true, applicationNumber: true, payload: true },
    orderBy: { createdAt: "asc" },
  });

  // Only applications sent to the TK environment we are talking to, with a
  // TK reference, and (in the daily run) not already final.
  const open = rows.filter((row) => {
    const payload = (row.payload ?? {}) as TkPayload;
    if (!payload.tkApi?.antragId || (payload.tkApi.environment ?? "staging") !== environment) return false;
    return options.ids ? true : !isTkStatusFinal(payload.tkStatus);
  });

  const result = { checked: 0, changed: 0, member: 0, cancelled: 0, emails: 0, failed: 0 };

  for (let index = 0; index < open.length; index += BATCH) {
    const batch = open.slice(index, index + BATCH);
    let entries: TkStatusEntry[];
    try {
      entries = await getTkMembershipStatus(batch.map((row) => (row.payload as TkPayload).tkApi!.antragId!));
    } catch (error) {
      result.failed += batch.length;
      console.error("TK STATUS FAILED:", error instanceof TkApiError ? `${error.status} ${error.message}` : error);
      continue;
    }

    const byAntragId = new Map(entries.map((entry) => [entry.antragId, entry]));
    for (const row of batch) {
      const entry = byAntragId.get((row.payload as TkPayload).tkApi!.antragId!);
      if (!entry) continue;
      result.checked += 1;
      try {
        const outcome = await saveTkStatus(row, entry);
        if (outcome.changed) result.changed += 1;
        if (outcome.becameMember) result.member += 1;
        if (outcome.becameCancelled) result.cancelled += 1;
        result.emails += outcome.emails;
      } catch (error) {
        result.failed += 1;
        console.error("TK STATUS SAVE FAILED:", row.applicationNumber, error);
      }
    }
  }

  return result;
}

async function saveTkStatus(
  row: { id: string; applicationNumber: string | null; payload: Prisma.JsonValue },
  entry: TkStatusEntry,
) {
  const payload = (row.payload ?? {}) as TkPayload;
  const previous = payload.tkStatus;
  const now = new Date().toISOString();
  const aktionen = Array.isArray(entry.aktionen) ? entry.aktionen : [];
  const changed =
    !previous ||
    previous.mitgliedsStatus !== entry.mitgliedsStatus ||
    previous.verguetungsStatus !== entry.verguetungsStatus;

  const next: TkStatus = {
    mitgliedsStatus: entry.mitgliedsStatus,
    verguetungsStatus: entry.verguetungsStatus,
    aktionen,
    checkedAt: now,
    changedAt: changed ? now : previous!.changedAt,
    history: changed
      ? [...(previous?.history ?? []), { mitgliedsStatus: entry.mitgliedsStatus, verguetungsStatus: entry.verguetungsStatus, at: now }].slice(-HISTORY_LIMIT)
      : previous!.history,
  };

  await prisma.insuranceApplication.update({
    where: { id: row.id },
    data: { payload: { ...payload, tkStatus: next } as unknown as Prisma.InputJsonValue },
  });

  const becameMember = entry.mitgliedsStatus === "Mitglied" && previous?.mitgliedsStatus !== "Mitglied";
  const becameCancelled = entry.mitgliedsStatus === "Storniert" && previous?.mitgliedsStatus !== "Storniert";
  if (becameMember || becameCancelled) {
    await syncTkCommission(row, becameMember ? "member" : "cancelled");
  }

  // Emails: membership only when it changes after our first check (the
  // customer already has TK's letter for older ones); new customer actions always.
  let emails = 0;
  const email = payload.personal?.email;
  const firstName = payload.personal?.firstName?.trim() || "there";
  if (email) {
    if (becameMember && previous) {
      if (await sendTkEmail(email, "You're now a TK member", memberEmail(firstName, row.applicationNumber))) emails += 1;
    }
    const known = new Set((previous?.aktionen ?? []).map((item) => item.aktion));
    const newActions = aktionen.filter((item) => CUSTOMER_ACTIONS.has(item.aktion) && !known.has(item.aktion));
    if (newActions.length) {
      const texts = newActions.map((item) => TK_ACTION_TEXT[item.aktion]);
      if (await sendTkEmail(email, "TK needs something from you", actionEmail(firstName, row.applicationNumber, texts))) emails += 1;
    }
  }

  return { changed, becameMember, becameCancelled, emails };
}

/**
 * Commission follows TK: member -> Approved, cancelled -> Not Eligible.
 * Paid and Rejected are admin decisions and stay untouched.
 */
async function syncTkCommission(row: { id: string; applicationNumber: string | null }, outcome: "member" | "cancelled") {
  const orderIds = [row.id, row.applicationNumber].filter((value): value is string => !!value);
  await prisma.application.updateMany({
    where: {
      product: PUBLIC_PRODUCT,
      orderId: { in: orderIds },
      commissionStatus: outcome === "member" ? "Pending" : { in: ["Pending", "Approved"] },
    },
    data: { commissionStatus: outcome === "member" ? "Approved" : "Not Eligible" },
  });
}

async function sendTkEmail(to: string, subject: string, html: string) {
  try {
    const { error } = await resend.emails.send({ from: "InsurBe <noreply@insurbe.com>", to, replyTo: "support@insurbe.com", subject, html });
    if (error) throw new Error(error.message);
    return true;
  } catch (error) {
    console.error("TK STATUS EMAIL FAILED:", error);
    return false;
  }
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);

const emailShell = (body: string) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#111827;line-height:1.55;">
    ${body}
    <p style="margin-top:24px;">If you have questions, just reply to this email.</p>
    <p>Your InsurBe team</p>
  </div>`;

function memberEmail(firstName: string, reference: string | null) {
  return emailShell(`
    <p>Hi ${escapeHtml(firstName)},</p>
    <p><strong>Good news: TK has confirmed your membership.</strong> You are now insured with TK.</p>
    <p>TK will send your membership confirmation and your health insurance card by post.</p>
    ${reference ? `<p style="color:#6b7280;font-size:13px;">Your InsurBe reference: ${escapeHtml(reference)}</p>` : ""}`);
}

function actionEmail(firstName: string, reference: string | null, texts: string[]) {
  return emailShell(`
    <p>Hi ${escapeHtml(firstName)},</p>
    <p>TK is processing your application and needs something from you:</p>
    <ul>${texts.map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul>
    ${
      tkDocumentUploadEnabled()
        ? `<p>You can upload it in your <a href="${escapeHtml(`${(process.env.NEXTAUTH_URL || "https://insurbe.com").replace(/\/$/, "")}/dashboard`)}">InsurBe dashboard</a> and we send it to TK for you. TK may also contact you by email or post.</p>`
        : `<p>TK will contact you with the details by email or post. Please follow their instructions so your application can be completed.</p>`
    }
    ${reference ? `<p style="color:#6b7280;font-size:13px;">Your InsurBe reference: ${escapeHtml(reference)}</p>` : ""}`);
}
