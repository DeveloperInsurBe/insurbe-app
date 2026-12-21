import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { Resend } from "resend";

import { ensureApplicationUserAccount } from "../ensureApplicationUserAccount";
import { prisma } from "../prisma";
import { resolveReferralAttribution } from "../referralAttribution";
import { HmrApiError, hmrMetadata, hmrRequest } from "./api";
import { fetchQuotes, QuoteError, type QuoteInput, type QuoteProduct } from "./quotes";

/**
 * HanseMerkur booking on InsurBe (phase 2):
 * 1. the price is fetched again on the server (never trusted from the browser),
 * 2. a reserved booking is created at HanseMerkur (policy number, RESERVED),
 * 3. HanseMerkur's hosted payment page is requested (Pay-by-Link) – card data
 *    never touches InsurBe,
 * 4. after payment the customer returns and the booking is read again; once
 *    CONFIRMED we store the policy link, the commission row and send an email.
 * Stored as InsuranceApplication (provider "HMR").
 */

export const hmrBookingEnabled = () => process.env.HMR_API_ENABLED === "true" && process.env.HMR_BOOKING_ENABLED === "true";

export const HMR_PROVIDER = "HMR";
/** Product name on the Application row of a confirmed booking (admin list). */
export const HMR_APPLICATION_PRODUCT = "Travel Health Insurance";
const resend = new Resend(process.env.RESEND_API_KEY);

export type BookingCustomer = {
  givenName: string;
  surname: string;
  email: string;
  telephone: string;
  streetName: string;
  streetNumber: string;
  postalCode: string;
  cityName: string;
  countryIsoCode: string;
};

const NAME = /^[\p{L}\p{Nd} .()/,;:&_\-']{1,60}$/u;

/** Checks the booking form. Throws QuoteError with a message to show. */
export function validateCustomer(input: Record<string, unknown>): BookingCustomer {
  const text = (key: string, max = 100) => (typeof input[key] === "string" ? (input[key] as string).trim().slice(0, max) : "");
  const customer: BookingCustomer = {
    givenName: text("givenName", 60),
    surname: text("surname", 60),
    email: text("email", 120).toLowerCase(),
    telephone: text("telephone", 30),
    streetName: text("streetName"),
    streetNumber: text("streetNumber", 20),
    postalCode: text("postalCode", 10),
    cityName: text("cityName"),
    countryIsoCode: text("countryIsoCode", 2).toUpperCase(),
  };
  if (!NAME.test(customer.givenName) || !NAME.test(customer.surname)) throw new QuoteError("Please enter your first and last name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email)) throw new QuoteError("Please enter a valid email address.");
  if (customer.telephone && !/^\+?[0-9 ()/-]{6,30}$/.test(customer.telephone)) throw new QuoteError("Please check the phone number.");
  if (!customer.streetName || !customer.streetNumber || !customer.cityName) throw new QuoteError("Please fill in your full address.");
  if (!/^[\p{L}\p{Nd} -]{1,10}$/u.test(customer.postalCode)) throw new QuoteError("Please check the postal code.");
  if (!/^[A-Z]{2}$/.test(customer.countryIsoCode)) throw new QuoteError("Please choose the country of your address.");
  return customer;
}

const iso = (date: string) => `${date}T00:00:00Z`;

type BookingResponse = {
  policyDetail?: { policyNumber?: string; status?: string; policyUrl?: string | null };
  booking?: { bookingTotalPremium?: { amount?: string; currency?: string } };
};

export type HmrPayload = {
  quote: QuoteInput;
  customer: BookingCustomer;
  product: Pick<QuoteProduct, "insuranceCompany" | "productId" | "title" | "premium" | "currency" | "contractBegin" | "contractEnd" | "documents">;
  policyNumber: string;
  policyStatus: string;
  policyUrl: string | null;
  approvalUrl: string | null;
  reservedAt: string;
  confirmedAt?: string;
  confirmationEmailSentAt?: string;
  returnToken: string;
};

/**
 * Starts a booking and returns HanseMerkur's payment page. The chosen product
 * is looked up again in fresh offers, so price and product come from HanseMerkur.
 */
export async function startHmrBooking(params: {
  quote: QuoteInput;
  productId: number;
  insuranceCompany: string;
  customer: BookingCustomer;
  partnerRef: string | null;
  /** Site the customer booked on; HanseMerkur's payment page sends them back there. */
  returnBaseUrl: string;
}) {
  const offers = await fetchQuotes(params.quote);
  const product = offers.find(
    (item) => item.productId === params.productId && item.insuranceCompany === params.insuranceCompany && !item.addOn,
  );
  if (!product) throw new QuoteError("This offer is no longer available. Please get your prices again.");

  const { quote, customer } = params;
  const address = {
    countryIsoCode: customer.countryIsoCode,
    postalCode: customer.postalCode,
    cityName: customer.cityName,
    streetName: customer.streetName,
    streetNumber: customer.streetNumber,
  };

  const booking = await hmrRequest<BookingResponse>("booking", "/v1/bookings?locale=en", {
    method: "POST",
    body: {
      metadata: hmrMetadata(product.insuranceCompany),
      coveredEvent: {
        bookingConfirmationDate: `${new Date().toISOString().slice(0, 10)}T00:00:00Z`, // start of today: HanseMerkur rejects "future" times if clocks differ
        eventStartDate: iso(quote.startDate),
        eventEndDate: iso(quote.endDate),
        arrivalDate: iso(quote.arrivalDate),
        destinationCountries: ["DE"],
      },
      insuredPersons: [
        {
          insuredPersonId: 1,
          ageGroup: "ADULT",
          birthDate: iso(quote.birthDate),
          countryOfResidence: quote.countryOfResidence,
          travelReason: quote.reason,
          givenName: customer.givenName,
          surname: customer.surname,
          address,
        },
      ],
      insuranceCustomer: {
        givenName: customer.givenName,
        surname: customer.surname,
        birthDate: iso(quote.birthDate),
        countryOfResidence: quote.countryOfResidence,
        contactData: { email: customer.email, ...(customer.telephone ? { telephone: customer.telephone } : {}), address },
      },
      products: [{ productInstanceId: product.productInstanceId, insuredPersonAllocations: [{ insuredPersonId: 1, coInsured: false }] }],
    },
  }).catch((error) => {
    // 4019: this person already has a HanseMerkur policy for (part of) these dates.
    if (error instanceof HmrApiError && error.code === "4019") {
      const existing = error.message.match(/PolNo\s*([A-Z0-9]+)/i)?.[1];
      throw new QuoteError(
        `${customer.givenName} is already insured with HanseMerkur for these dates${existing ? ` (policy ${existing})` : ""}. ` +
          "Please check your email for your documents, or contact support@insurbe.com if this is not right.",
        409,
      );
    }
    throw error;
  });
  const policyNumber = booking.policyDetail?.policyNumber;
  if (!policyNumber) throw new HmrApiError("HanseMerkur returned no policy number", 502);

  const referral = await resolveReferralAttribution(params.partnerRef);
  const returnToken = randomUUID();
  const payload: HmrPayload = {
    quote,
    customer,
    product: {
      insuranceCompany: product.insuranceCompany,
      productId: product.productId,
      title: product.title,
      premium: product.premium,
      currency: product.currency,
      contractBegin: product.contractBegin,
      contractEnd: product.contractEnd,
      documents: product.documents,
    },
    policyNumber,
    policyStatus: booking.policyDetail?.status ?? "RESERVED",
    policyUrl: null,
    approvalUrl: null,
    reservedAt: new Date().toISOString(),
    returnToken,
  };

  const record = await prisma.insuranceApplication.create({
    data: {
      provider: HMR_PROVIDER,
      status: "RESERVED",
      applicationNumber: `HMR-${policyNumber}`,
      partnerId: referral.isAttributed ? referral.partnerId : null,
      source: referral.isAttributed ? referral.source : "user",
      payload: payload as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  });

  // HanseMerkur's hosted payment page; the customer comes back to our return page
  // on the same site they booked on (dev bookings must not return to the live site).
  const baseUrl = params.returnBaseUrl;
  const payment = await hmrRequest<{ approvalUrl?: string }>("payment", "/v1/payments?locale=en", {
    method: "POST",
    body: {
      metadata: hmrMetadata(product.insuranceCompany),
      policyNumber,
      paymentMethod: {
        type: "PAY_BY_LINK",
        paymentCycle: "ONCE",
        // "src" stays last: HanseMerkur glues "?status=..." to the end of the URL.
        returnUrl: `${baseUrl}/insurance/hansemerkur/return?ref=${record.id}&token=${returnToken}&src=hmr`,
      },
    },
  });
  if (!payment.approvalUrl || !/^https:\/\/[a-z0-9.-]+\.hmrv\.de\//i.test(payment.approvalUrl)) {
    throw new HmrApiError("HanseMerkur returned no payment page", 502);
  }

  await prisma.insuranceApplication.update({
    where: { id: record.id },
    data: { payload: { ...payload, approvalUrl: payment.approvalUrl } as unknown as Prisma.InputJsonValue },
  });
  return { approvalUrl: payment.approvalUrl, policyNumber };
}

const RETURN_HOSTS = /^(?:www\.)?insurbe\.com$|^dev\.insurbe\.com$|^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$/i;

/**
 * Base URL for HanseMerkur's return link: HMR_RETURN_BASE_URL if set, else the
 * site the booking request came from (only our own hosts), else the main site.
 */
export function hmrReturnBaseUrl(requestUrl: string) {
  const configured = process.env.HMR_RETURN_BASE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  try {
    const url = new URL(requestUrl);
    if (RETURN_HOSTS.test(url.host)) return url.origin;
  } catch {
    // fall through
  }
  return (process.env.NEXTAUTH_URL || "https://insurbe.com").replace(/\/+$/, "");
}

/** Loads our booking record for the return page (id + secret token from the return URL). */
export async function findHmrBooking(rawId: string, rawToken: string) {
  // HanseMerkur appends "?status=..." to our return URL even though it already
  // has a query, so that text can end up glued to the last parameter.
  const id = rawId.split("?")[0];
  const token = rawToken.split("?")[0];
  if (!id || !token || id.length > 64 || token.length > 64) return null;
  const record = await prisma.insuranceApplication.findUnique({
    where: { id },
    select: { id: true, provider: true, status: true, payload: true, partnerId: true, source: true },
  });
  const payload = record?.payload as unknown as HmrPayload | null;
  if (!record || record.provider !== HMR_PROVIDER || !payload || payload.returnToken !== token) return null;
  return { ...record, payload };
}

/**
 * Reads the booking at HanseMerkur after the customer returns from payment.
 * When it is CONFIRMED (first time): store policy link, commission row,
 * customer account and confirmation email. Safe to call repeatedly.
 */
export async function refreshHmrBooking(record: NonNullable<Awaited<ReturnType<typeof findHmrBooking>>>) {
  const { payload } = record;
  if (record.status === "CONFIRMED" || record.status === "EXPIRED") return payload;

  const query = new URLSearchParams({
    requestorId: process.env.HMR_REQUESTOR_ID ?? "",
    partnerId: process.env.HMR_TERMINAL_ID ?? "",
    insuranceCompany: payload.product.insuranceCompany,
    locale: "en",
  });
  const booking = await hmrRequest<BookingResponse>("booking", `/v1/bookings/${encodeURIComponent(payload.policyNumber)}?${query}`, {
    method: "GET",
  });
  const status = booking.policyDetail?.status ?? payload.policyStatus;
  if (status !== "CONFIRMED") {
    if (status !== payload.policyStatus) {
      const next = { ...payload, policyStatus: status };
      await prisma.insuranceApplication.update({ where: { id: record.id }, data: { payload: next as unknown as Prisma.InputJsonValue } });
      return next;
    }
    return payload;
  }

  // Confirm once (a second visit finds status CONFIRMED and stops above).
  const confirmed: HmrPayload = {
    ...payload,
    policyStatus: "CONFIRMED",
    // Only ever link to HanseMerkur's own servers.
    policyUrl: /^https:\/\/[a-z0-9.-]+\.hmrv\.de\//i.test(booking.policyDetail?.policyUrl ?? "") ? booking.policyDetail!.policyUrl! : null,
    confirmedAt: new Date().toISOString(),
  };
  const claimed = await prisma.insuranceApplication.updateMany({
    where: { id: record.id, status: { not: "CONFIRMED" } },
    data: { status: "CONFIRMED", payload: confirmed as unknown as Prisma.InputJsonValue },
  });
  if (claimed.count !== 1) return confirmed;

  const { customer } = payload;
  // Every confirmed booking gets an Application row so it shows in the admin
  // list; commission only when a partner or agent referred the customer.
  {
    const referral = record.partnerId
      ? await resolveReferralAttribution(record.partnerId)
      : { isAttributed: false as const, commission: 0 };
    await prisma.application.create({
      data: {
        orderId: `HMR-${payload.policyNumber}`,
        pdfBase64: "",
        status: "Submitted",
        userId: customer.email,
        firstName: customer.givenName,
        lastName: customer.surname,
        partnerId: record.partnerId,
        source: record.source ?? "user",
        product: HMR_APPLICATION_PRODUCT,
        commission: referral.isAttributed ? referral.commission : 0,
        commissionStatus: referral.isAttributed ? "Pending" : "Not Eligible",
      },
    });
  }

  await ensureApplicationUserAccount({ email: customer.email, firstName: customer.givenName, lastName: customer.surname }).catch(
    (error) => console.error("HMR ACCOUNT ERROR:", error),
  );

  try {
    await resend.emails.send({
      from: "InsurBe <noreply@insurbe.com>",
      to: customer.email,
      subject: "Your HanseMerkur health insurance is confirmed",
      html: confirmationEmail(confirmed),
    });
    await prisma.insuranceApplication.update({
      where: { id: record.id },
      data: { payload: { ...confirmed, confirmationEmailSentAt: new Date().toISOString() } as unknown as Prisma.InputJsonValue },
    });
  } catch (error) {
    console.error("HMR CONFIRMATION EMAIL ERROR:", error);
  }
  return confirmed;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
const day = (value: string) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Europe/Berlin" }) : "";

function confirmationEmail(payload: HmrPayload) {
  const { product } = payload;
  return `
  <div style="font-family:Arial,sans-serif;background:#f4f6fb;padding:32px 16px;">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">
      <div style="background:linear-gradient(90deg,#6D28D9,#9333EA);padding:22px;text-align:center;"><h2 style="color:#fff;margin:0;">InsurBe</h2></div>
      <div style="padding:28px;color:#333;font-size:15px;line-height:1.6;">
        <h3 style="margin-top:0;">Hello ${escapeHtml(payload.customer.givenName)}, you're insured!</h3>
        <p>Your payment was received and HanseMerkur confirmed your insurance.</p>
        <table style="width:100%;font-size:14px;border-collapse:collapse;">
          <tr><td style="padding:4px 0;color:#666;">Policy number</td><td style="padding:4px 0;"><b>${escapeHtml(payload.policyNumber)}</b></td></tr>
          <tr><td style="padding:4px 0;color:#666;">Product</td><td style="padding:4px 0;">${escapeHtml(product.title)}</td></tr>
          <tr><td style="padding:4px 0;color:#666;">Cover</td><td style="padding:4px 0;">${day(product.contractBegin)} – ${day(product.contractEnd)}</td></tr>
          <tr><td style="padding:4px 0;color:#666;">Premium</td><td style="padding:4px 0;">${product.premium.toFixed(2)} ${escapeHtml(product.currency)}</td></tr>
        </table>
        ${payload.policyUrl ? `<p style="text-align:center;margin:24px 0;"><a href="${payload.policyUrl}" style="background:#6D28D9;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;">Download your insurance certificate</a></p>` : ""}
        <p style="font-size:13px;color:#666;">HanseMerkur will also send you your documents. Questions? <a href="mailto:support@insurbe.com" style="color:#6D28D9;">support@insurbe.com</a></p>
      </div>
    </div>
  </div>`;
}

/**
 * Safety net for customers who pay but never come back to our return page:
 * checks open (RESERVED) bookings of the last 15 days at HanseMerkur and
 * confirms the paid ones. HanseMerkur drops unpaid reservations after 14 days.
 */
export async function checkOpenHmrBookings(limit = 50) {
  const since = new Date(Date.now() - 15 * 86_400_000);
  const open = await prisma.insuranceApplication.findMany({
    where: { provider: HMR_PROVIDER, status: "RESERVED", createdAt: { gte: since } },
    orderBy: { createdAt: "asc" },
    take: limit,
    select: { id: true, provider: true, status: true, payload: true, partnerId: true, source: true },
  });
  let confirmed = 0;
  let expired = 0;
  let failed = 0;
  for (const row of open) {
    const payload = row.payload as unknown as HmrPayload;
    if (!payload?.policyNumber) continue;
    try {
      const result = await refreshHmrBooking({ ...row, payload });
      if (result.policyStatus === "CONFIRMED") confirmed += 1;
    } catch (error) {
      // 4020: HanseMerkur no longer knows the reservation (unpaid, dropped after 14 days).
      const reservedAt = Date.parse(payload.reservedAt);
      if (error instanceof HmrApiError && error.code === "4020" && Date.now() - reservedAt > 14 * 86_400_000) {
        await prisma.insuranceApplication.updateMany({
          where: { id: row.id, status: "RESERVED" },
          data: { status: "EXPIRED", payload: { ...payload, policyStatus: "EXPIRED" } as unknown as Prisma.InputJsonValue },
        });
        expired += 1;
        continue;
      }
      failed += 1;
      console.error("HMR CHECK ERROR:", payload.policyNumber, (error as Error).message);
    }
  }
  return { checked: open.length, confirmed, expired, failed };
}
