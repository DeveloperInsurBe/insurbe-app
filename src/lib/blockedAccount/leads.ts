import { Resend } from "resend";

import { prisma } from "../prisma";
import { resolveReferralAttribution } from "../referralAttribution";
import {
  BLOCKED_ACCOUNT_CONSENT_VERSION,
  BLOCKED_ACCOUNT_DURATIONS,
  BLOCKED_ACCOUNT_TEAM_EMAIL,
  blockedAccountTotal,
} from "./config";

/**
 * Blocked account leads: the customer leaves name and contact details on
 * insurbe.com/blocked-account, we store the lead, email the team and send the
 * customer a confirmation. Opening the account itself happens with the bank later.
 */

const resend = new Resend(process.env.RESEND_API_KEY);

export class BlockedAccountLeadError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export type BlockedAccountLeadInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  countryOfResidence: string | null;
  monthlyAmount: number | null;
  durationMonths: number | null;
  plannedStart: string | null;
  message: string | null;
};

const NAME = /^[\p{L}\p{M}' .-]{1,60}$/u;

/** Checks the form. Throws BlockedAccountLeadError with a message to show. */
export function validateBlockedAccountLead(body: Record<string, unknown>): BlockedAccountLeadInput {
  const text = (key: string, max: number) => (typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : "");
  const firstName = text("firstName", 60);
  const lastName = text("lastName", 60);
  const email = text("email", 120).toLowerCase();
  const phone = text("phone", 30);
  const country = text("countryOfResidence", 2).toUpperCase();
  const plannedStart = text("plannedStart", 7);
  const message = text("message", 1000);
  const monthly = Number(body.monthlyAmount);
  const months = Number(body.durationMonths);

  if (!NAME.test(firstName) || !NAME.test(lastName)) throw new BlockedAccountLeadError("Please enter your first and last name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new BlockedAccountLeadError("Please enter a valid email address.");
  if (phone && !/^\+?[0-9 ()/-]{6,30}$/.test(phone)) throw new BlockedAccountLeadError("Please check the phone number.");
  if (country && !/^[A-Z]{2}$/.test(country)) throw new BlockedAccountLeadError("Please choose your country.");
  if (plannedStart && !/^\d{4}-(0[1-9]|1[0-2])$/.test(plannedStart)) throw new BlockedAccountLeadError("Please check the start month.");
  if (body.consent !== true) throw new BlockedAccountLeadError("Please agree that we may contact you.");

  return {
    firstName,
    lastName,
    email,
    phone: phone || null,
    countryOfResidence: country || null,
    monthlyAmount: Number.isInteger(monthly) && monthly > 0 && monthly < 100_000 ? monthly : null,
    durationMonths: (BLOCKED_ACCOUNT_DURATIONS as readonly number[]).includes(months) ? months : null,
    plannedStart: plannedStart || null,
    message: message || null,
  };
}

/** Stores the lead, then emails the team and the customer. A failed email never loses the lead. */
export async function createBlockedAccountLead(input: BlockedAccountLeadInput, partnerRef: string | null) {
  const referral = await resolveReferralAttribution(partnerRef);
  const lead = await prisma.blockedAccountLead.create({
    data: {
      ...input,
      consentAt: new Date(),
      consentVersion: BLOCKED_ACCOUNT_CONSENT_VERSION,
      partnerId: referral.isAttributed ? referral.partnerId : null,
      source: referral.isAttributed ? referral.source : "website",
    },
    select: { id: true },
  });

  try {
    await resend.emails.send({
      from: "InsurBe <noreply@insurbe.com>",
      to: BLOCKED_ACCOUNT_TEAM_EMAIL,
      replyTo: input.email,
      subject: `New blocked account lead: ${input.firstName} ${input.lastName}`,
      html: blockedAccountTeamEmail(input, referral.isAttributed ? referral.partnerId : null),
    });
    await prisma.blockedAccountLead.update({ where: { id: lead.id }, data: { teamEmailSentAt: new Date() } });
  } catch (error) {
    console.error("BLOCKED ACCOUNT TEAM EMAIL ERROR:", error);
  }

  try {
    await resend.emails.send({
      from: "InsurBe <noreply@insurbe.com>",
      to: input.email,
      subject: "We received your blocked account request",
      html: blockedAccountConfirmationEmail(input),
    });
    await prisma.blockedAccountLead.update({ where: { id: lead.id }, data: { confirmationSentAt: new Date() } });
  } catch (error) {
    console.error("BLOCKED ACCOUNT CONFIRMATION EMAIL ERROR:", error);
  }

  return lead;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] as string);
const euro = (amount: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

function blockedAccountTeamEmail(input: BlockedAccountLeadInput, partnerId: string | null) {
  const plan =
    input.monthlyAmount && input.durationMonths
      ? `${euro(input.monthlyAmount)} × ${input.durationMonths} months = ${euro(blockedAccountTotal(input.monthlyAmount, input.durationMonths).blocked)}`
      : "–";
  const rows: [string, string][] = [
    ["Name", `${input.firstName} ${input.lastName}`],
    ["Email", input.email],
    ["Phone", input.phone ?? "–"],
    ["Lives in", input.countryOfResidence ?? "–"],
    ["Planned amount", plan],
    ["Start", input.plannedStart ?? "–"],
    ["Partner", partnerId ?? "–"],
    ["Message", input.message ?? "–"],
  ];
  return `
  <div style="font-family:Arial,sans-serif;font-size:14px;color:#222;">
    <h2 style="margin:0 0 12px;">New blocked account lead</h2>
    <table style="border-collapse:collapse;">
      ${rows.map(([label, value]) => `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top;">${label}</td><td style="padding:4px 0;">${escapeHtml(value)}</td></tr>`).join("")}
    </table>
    <p style="margin-top:16px;color:#666;">Manage all leads in the admin panel under "Blocked account leads".</p>
  </div>`;
}

function blockedAccountConfirmationEmail(input: BlockedAccountLeadInput) {
  return `
  <div style="font-family:Arial,sans-serif;background:#f4f6fb;padding:32px 16px;">
    <div style="max-width:560px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.08);">
      <div style="background:linear-gradient(90deg,#6D28D9,#9333EA);padding:22px;text-align:center;"><h2 style="color:#fff;margin:0;">InsurBe</h2></div>
      <div style="padding:28px;color:#333;font-size:15px;line-height:1.6;">
        <h3 style="margin-top:0;">Hello ${escapeHtml(input.firstName)},</h3>
        <p>Thank you for your interest in a blocked account. We received your request and will get in touch with you soon to help you open your account.</p>
        <p>Good to know: many students also need health insurance for their visa and enrolment. We can help you with that at the same time.</p>
        <p style="font-size:13px;color:#666;">Questions? Just reply to this email or write to <a href="mailto:support@insurbe.com" style="color:#6D28D9;">support@insurbe.com</a>.</p>
      </div>
    </div>
  </div>`;
}
