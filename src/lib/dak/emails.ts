import { Resend } from "resend";

import { DAK_FEEDBACK_TYPE_LABEL, type DakFeedbackType } from "./feedback";

const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = "InsurBe <noreply@insurbe.com>";
export const DAK_SUPPORT_EMAIL = "support@insurbe.com";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const paragraphs = (value: string) =>
  escapeHtml(value)
    .split(/\n{2,}/)
    .map((part) => `<p style="margin:0 0 12px">${part.replace(/\n/g, "<br>")}</p>`)
    .join("");

const formatDate = (value: Date | string) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "long", year: "numeric", timeZone: "Europe/Berlin" }).format(
    typeof value === "string" ? new Date(value) : value,
  );

function layout(title: string, body: string) {
  return `
    <div style="font-family:Arial,sans-serif;line-height:1.6;background:#f9fafb;padding:30px">
      <div style="max-width:600px;margin:auto;background:#ffffff;border-radius:12px;padding:32px;color:#1f2937">
        <h2 style="margin:0 0 16px;color:#820ad1">${title}</h2>
        ${body}
        <p style="margin:24px 0 0;color:#6b7280;font-size:13px">
          Questions? Reply to this email or write to ${DAK_SUPPORT_EMAIL}.<br>Your InsurBe team
        </p>
      </div>
    </div>`;
}

async function send(options: Parameters<typeof resend.emails.send>[0]) {
  const { error } = await resend.emails.send(options);
  if (error) throw new Error(`Resend: ${error.message}`);
}

type Customer = { email: string; name: string; caseNumber: string };

export function sendDakInfoRequestEmail(
  customer: Customer,
  request: { message: string; relatedField?: string | null; dueDate?: Date | null },
  /** Customer dashboard, when customers can reply there. */
  dashboardUrl?: string,
) {
  return send({
    from: FROM,
    to: customer.email,
    replyTo: DAK_SUPPORT_EMAIL,
    subject: `Information needed for your DAK application ${customer.caseNumber}`,
    html: layout(
      "We need a little more information",
      `<p style="margin:0 0 12px">Dear ${escapeHtml(customer.name)},</p>
       <p style="margin:0 0 12px">DAK is reviewing your application <b>${customer.caseNumber}</b> and needs the following${
         request.relatedField ? ` regarding <b>${escapeHtml(request.relatedField)}</b>` : ""
       }:</p>
       <div style="background:#f5f3ff;border-radius:8px;padding:16px;margin:0 0 16px">${paragraphs(request.message)}</div>
       ${request.dueDate ? `<p style="margin:0 0 12px">Please send it by <b>${formatDate(request.dueDate)}</b>.</p>` : ""}
       ${
         dashboardUrl
           ? `<p style="margin:0 0 16px">Sign in to your InsurBe account and use the <b>Reply</b> button on your DAK application to send the information or documents.</p>
              <p style="margin:0"><a href="${dashboardUrl}" style="background:#820ad1;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Reply in your dashboard</a></p>`
           : `<p style="margin:0">Reply to this email with the requested information or documents.</p>`
       }`,
    ),
  });
}

export function sendDakClosedEmail(customer: Customer, outcome: "Cancelled" | "Not Eligible", reason: string) {
  const cancelled = outcome === "Cancelled";
  return send({
    from: FROM,
    to: customer.email,
    replyTo: DAK_SUPPORT_EMAIL,
    subject: cancelled
      ? `Your DAK application ${customer.caseNumber} was cancelled`
      : `Update on your DAK application ${customer.caseNumber}`,
    html: layout(
      cancelled ? "Your application was cancelled" : "Your application could not be accepted",
      `<p style="margin:0 0 12px">Dear ${escapeHtml(customer.name)},</p>
       <p style="margin:0 0 12px">${
         cancelled
           ? `Your DAK application <b>${customer.caseNumber}</b> was cancelled.`
           : `After reviewing your application <b>${customer.caseNumber}</b>, DAK has decided that you are not eligible for membership.`
       }</p>
       <div style="background:#f5f3ff;border-radius:8px;padding:16px;margin:0 0 16px"><b>Reason</b>${paragraphs(reason)}</div>
       ${cancelled ? `<p style="margin:0">You are welcome to submit a new application at any time.</p>` : ""}`,
    ),
  });
}

export function sendDakActiveEmail(
  customer: Customer,
  allocation: { membershipNumber: string; kvnr?: string | null; startDate: string },
  letters: { filename: string; content: Buffer }[] = [],
) {
  return send({
    from: FROM,
    to: customer.email,
    replyTo: DAK_SUPPORT_EMAIL,
    subject: `Welcome to DAK – your membership is active (${customer.caseNumber})`,
    html: layout(
      "Your DAK membership is active",
      `<p style="margin:0 0 12px">Dear ${escapeHtml(customer.name)},</p>
       <p style="margin:0 0 12px">Good news: DAK has confirmed your health insurance.</p>
       <table style="border-collapse:collapse;margin:0 0 16px">
         <tr><td style="padding:4px 16px 4px 0;color:#6b7280">Membership number</td><td><b>${escapeHtml(allocation.membershipNumber)}</b></td></tr>
         ${allocation.kvnr ? `<tr><td style="padding:4px 16px 4px 0;color:#6b7280">Health insurance number (KVNR)</td><td><b>${escapeHtml(allocation.kvnr)}</b></td></tr>` : ""}
         <tr><td style="padding:4px 16px 4px 0;color:#6b7280">Insured from</td><td><b>${formatDate(allocation.startDate)}</b></td></tr>
       </table>
       ${
         letters.length > 1
           ? `<p style="margin:0">Attached are your membership letter from DAK and an English membership confirmation from InsurBe.</p>`
           : letters.length
             ? `<p style="margin:0">Your membership confirmation letter is attached.</p>`
             : ""
       }`,
    ),
    attachments: letters.length ? letters : undefined,
  });
}

export function sendDakSupportTicketEmail(ticket: { reviewerName: string; reviewerEmail: string; subject: string; message: string }) {
  return send({
    from: FROM,
    to: DAK_SUPPORT_EMAIL,
    replyTo: ticket.reviewerEmail,
    subject: `[DAK Portal] ${ticket.subject}`,
    html: layout(
      "New message from the DAK portal",
      `<p style="margin:0 0 12px"><b>${escapeHtml(ticket.reviewerName)}</b> (${escapeHtml(ticket.reviewerEmail)}) wrote:</p>
       <div style="background:#f5f3ff;border-radius:8px;padding:16px">${paragraphs(ticket.message)}</div>`,
    ),
  });
}

export function sendDakFeedbackEmail(feedback: {
  reviewerName: string;
  reviewerEmail: string;
  type: DakFeedbackType;
  pagePath: string | null;
  pageLabel: string | null;
  message: string;
}) {
  const typeLabel = DAK_FEEDBACK_TYPE_LABEL[feedback.type];
  const where = feedback.pagePath
    ? `${escapeHtml(feedback.pageLabel || "Page")} <span style="color:#6b7280">(${escapeHtml(feedback.pagePath)})</span>`
    : "The whole portal";
  return send({
    from: FROM,
    to: DAK_SUPPORT_EMAIL,
    replyTo: feedback.reviewerEmail,
    subject: `[DAK Portal Feedback] ${typeLabel}${feedback.pageLabel ? ` – ${feedback.pageLabel}` : ""}`,
    html: layout(
      `New feedback: ${typeLabel}`,
      `<p style="margin:0 0 12px"><b>${escapeHtml(feedback.reviewerName)}</b> (${escapeHtml(feedback.reviewerEmail)}) sent feedback from the DAK portal.</p>
       <p style="margin:0 0 12px"><b>About:</b> ${where}</p>
       <div style="background:#f5f3ff;border-radius:8px;padding:16px">${paragraphs(feedback.message)}</div>
       <p style="margin:12px 0 0;color:#6b7280;font-size:13px">All feedback: InsurBe admin → DAK Portal → Feedback.</p>`,
    ),
  });
}

/** Reminder to the customer: please add your German address (German address reminder). */
export function sendDakAddressReminderEmail(
  customer: Customer,
  reminder: { arrivalDate: string; reminder: number; of: number },
  /** Customer dashboard, when customers can add the address there. */
  dashboardUrl?: string,
) {
  return send({
    from: FROM,
    to: customer.email,
    replyTo: DAK_SUPPORT_EMAIL,
    subject:
      reminder.reminder === 1
        ? `Please add your German address – DAK application ${customer.caseNumber}`
        : `Reminder: please add your German address – DAK application ${customer.caseNumber}`,
    html: layout(
      "Welcome to Germany! Please add your German address",
      `<p style="margin:0 0 12px">Dear ${escapeHtml(customer.name)},</p>
       <p style="margin:0 0 12px">According to your university letter you arrived in Germany around <b>${formatDate(`${reminder.arrivalDate}T12:00:00Z`)}</b>.
       DAK needs your <b>German address</b> for your health insurance <b>${customer.caseNumber}</b>, for example to send you your health insurance card.</p>
       ${
         dashboardUrl
           ? `<p style="margin:0 0 16px">Please sign in to your InsurBe account and add your address on your DAK application. It only takes a minute.</p>
              <p style="margin:0 0 16px"><a href="${dashboardUrl}" style="background:#820ad1;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Add my German address</a></p>`
           : `<p style="margin:0 0 16px">Please reply to this email with your German address (street and house number, postal code, city).</p>`
       }
       <p style="margin:0;color:#6b7280;font-size:13px">Already added it? Then you can ignore this email.</p>`,
    ),
  });
}

import type { DakReviewerAlertKind } from "./notificationPrefs";
export type { DakReviewerAlertKind } from "./notificationPrefs";

const REVIEWER_ALERTS: Record<
  DakReviewerAlertKind,
  { subject: (caseNumber: string) => string; title: string; text: (name: string, caseNumber: string) => string }
> = {
  new_application: {
    subject: (caseNumber) => `New DAK application ${caseNumber}`,
    title: "New DAK application",
    text: (name, caseNumber) => `A new application from <b>${name}</b> (<b>${caseNumber}</b>) is waiting for review.`,
  },
  customer_response: {
    subject: (caseNumber) => `Customer replied – DAK application ${caseNumber}`,
    title: "A customer has replied",
    text: (name, caseNumber) => `<b>${name}</b> responded to your information request on <b>${caseNumber}</b>.`,
  },
  address_updated: {
    subject: (caseNumber) => `German address added – DAK application ${caseNumber}`,
    title: "German address added",
    text: (name, caseNumber) => `<b>${name}</b> added their German address to <b>${caseNumber}</b>.`,
  },
  request_overdue: {
    subject: (caseNumber) => `Information request overdue – DAK application ${caseNumber}`,
    title: "Information request overdue",
    text: (name, caseNumber) =>
      `The due date of your information request on <b>${caseNumber}</b> has passed, and <b>${name}</b> has not replied yet.`,
  },
};

/** Alert to DAK reviewers: a new application, a customer reply, a German address or an overdue request. */
export function sendDakReviewerAlert(
  to: string,
  alert: { kind: DakReviewerAlertKind; caseNumber: string; applicantName: string; link: string },
) {
  const copy = REVIEWER_ALERTS[alert.kind];
  return send({
    from: FROM,
    to,
    subject: copy.subject(alert.caseNumber),
    html: layout(
      copy.title,
      `<p style="margin:0 0 12px">${copy.text(escapeHtml(alert.applicantName), alert.caseNumber)}</p>
       <p style="margin:20px 0"><a href="${alert.link}" style="background:#820ad1;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">Open in the DAK portal</a></p>
       <p style="margin:0;color:#6b7280;font-size:13px">You receive this email because you are a reviewer in the DAK Provider Portal. You can choose which emails you get under Account &amp; Security → Notifications.</p>`,
    ),
  });
}
