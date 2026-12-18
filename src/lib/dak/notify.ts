import { prisma } from "../prisma";
import { DAK_REVIEWER_ROLE } from "./roles";
import { sendDakReviewerAlert } from "./emails";
import { prefColumnFor, type DakReviewerAlertKind } from "./notificationPrefs";

export const siteUrl = () => (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://insurbe.com").replace(/\/+$/, "");

/**
 * Emails every DAK reviewer who wants this kind of email (Account →
 * Notifications; all on by default). Never throws: an alert must not break
 * the submission, the reply or the daily job.
 * Local testing: APPLICATIONS_TEAM_EMAIL_OVERRIDE sends the alert only there
 * (still only when at least one reviewer has this email switched on).
 */
export async function notifyDakReviewers(alert: {
  kind: DakReviewerAlertKind;
  caseNumber: string;
  applicantName: string;
}) {
  try {
    const wanted = (
      await prisma.user.findMany({
        where: { role: DAK_REVIEWER_ROLE, [prefColumnFor(alert.kind)]: true },
        select: { email: true },
      })
    ).map((user) => user.email);
    const override = process.env.APPLICATIONS_TEAM_EMAIL_OVERRIDE?.trim();
    const recipients = override && wanted.length ? [override] : wanted;
    if (!recipients.length) return 0;

    const link = `${siteUrl()}/dak-portal/applications/${encodeURIComponent(alert.caseNumber)}`;
    // One email per reviewer, so reviewers don't see each other's addresses.
    const results = await Promise.allSettled(recipients.map((to) => sendDakReviewerAlert(to, { ...alert, link })));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error("DAK REVIEWER ALERT FAILED:", alert.caseNumber, recipients[index], result.reason);
      }
    });
    return results.filter((result) => result.status === "fulfilled").length;
  } catch (error) {
    console.error("DAK REVIEWER ALERT FAILED:", alert.caseNumber, error);
    return 0;
  }
}
