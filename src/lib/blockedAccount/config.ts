/**
 * Blocked account (Sperrkonto) page – insurbe.com/blocked-account.
 * All numbers and settings for the page live here, so they can be changed in one place.
 * Everything blocked-account related is kept in src/lib/blockedAccount and src/app/blocked-account.
 */

/**
 * Monthly amount students must show for a German student visa (2025/26 guidance: €992 per month,
 * €11,904 per year). Check every year – the authorities adjust it.
 */
export const BLOCKED_ACCOUNT_MONTHLY_REQUIRED = 992;

/** Durations the calculator offers, in months. */
export const BLOCKED_ACCOUNT_DURATIONS = [3, 6, 12] as const;
export const BLOCKED_ACCOUNT_DEFAULT_DURATION = 12;

/**
 * One-off costs shown in the calculator, taken from the Pluro site.
 * TODO before go-live: confirm with the bank partner (Pluro showed a €70 buffer in one place and €80 in another).
 */
export const BLOCKED_ACCOUNT_COSTS = [
  { key: "buffer", label: "Buffer (paid back with your first payout)", amount: 70 },
  { key: "setup", label: "One-time setup fee", amount: 99 },
  { key: "admin", label: "Administrative fee", amount: 6 },
] as const;

/** Version of the consent text on the lead form. Change it when the text changes. */
export const BLOCKED_ACCOUNT_CONSENT_VERSION = "2026-12-01";
export const BLOCKED_ACCOUNT_CONSENT_TEXT =
  "I agree that InsurBe stores my details and contacts me about opening a blocked account. I can withdraw this at any time by writing to support@insurbe.com.";

/** Who gets an email for every new lead. */
export const BLOCKED_ACCOUNT_TEAM_EMAIL = process.env.BLOCKED_ACCOUNT_TEAM_EMAIL || "developer@insurbe.com";

/** Lead statuses as the admin page shows them. */
export const BLOCKED_ACCOUNT_LEAD_STATUSES = {
  new: "New",
  contacted: "Contacted",
  done: "Account opened",
  not_interested: "Not interested",
} as const;
export type BlockedAccountLeadStatus = keyof typeof BLOCKED_ACCOUNT_LEAD_STATUSES;
export const isBlockedAccountLeadStatus = (value: unknown): value is BlockedAccountLeadStatus =>
  typeof value === "string" && value in BLOCKED_ACCOUNT_LEAD_STATUSES;

/** Total the customer has to deposit: monthly amount × months + one-off costs. */
export function blockedAccountTotal(monthly: number, months: number) {
  const blocked = Math.max(0, Math.round(monthly)) * months;
  const costs = BLOCKED_ACCOUNT_COSTS.reduce((sum, cost) => sum + cost.amount, 0);
  return { blocked, costs, total: blocked + costs };
}
