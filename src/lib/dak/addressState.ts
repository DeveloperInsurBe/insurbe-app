/**
 * German address reminder.
 *
 * Applicants abroad give their home address. After they arrive in Germany DAK
 * needs their German address. The reviewer enters the arrival / study start
 * date from the university letter; from then on:
 *  - the DAK portal shows "German address pending" (from the arrival date)
 *    and "overdue" once all reminders went out,
 *  - the customer gets up to 3 emails, 7, 14 and 21 days after arrival,
 *  - the customer adds the address in their dashboard, the reviewers get an
 *    email and the case history an entry.
 * Nothing is asked of applicants whose application address is already in
 * Germany, or of cancelled / not eligible applications.
 *
 * Behind DAK_ADDRESS_REMINDER: while it is off the portal, the dashboard and
 * the daily job behave exactly as before.
 */
/* Pure helpers, safe to import anywhere (no database, no email). */

export const dakAddressReminderEnabled = () => process.env.DAK_ADDRESS_REMINDER === "true";

export const DAK_ADDRESS_FIRST_REMINDER_DAYS = 7;
export const DAK_ADDRESS_REMINDER_INTERVAL_DAYS = 7;
export const DAK_ADDRESS_MAX_REMINDERS = 3;
/** Overdue once the last reminder is a week old: 7 + 7 * 3 = 28 days after arrival. */
export const DAK_ADDRESS_OVERDUE_DAYS =
  DAK_ADDRESS_FIRST_REMINDER_DAYS + DAK_ADDRESS_REMINDER_INTERVAL_DAYS * DAK_ADDRESS_MAX_REMINDERS;

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DAK_ADDRESS_CLOSED_STATUSES: string[] = ["Cancelled", "Not Eligible"];

/** Today in Germany as YYYY-MM-DD. */
export const berlinToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

const dayNumber = (value: string) => Math.floor(Date.parse(`${value}T00:00:00Z`) / DAY_MS);
export const addDays = (value: string, days: number) => new Date((dayNumber(value) + days) * DAY_MS).toISOString().slice(0, 10);

export const isValidArrivalDate = (value: string) => {
  if (!DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  const year = parsed.getUTCFullYear();
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && year >= 2020 && year <= 2040;
};

/** The application address is already in Germany, so no German address is needed. */
export const homeAddressIsGerman = (country: string) => /^(germany|deutschland|de|deu)$/i.test(country.trim());

export type DakAddressState = "no_date" | "upcoming" | "pending" | "overdue" | "received";

/** null = no German address needed for this case. */
export function dakAddressState(
  item: { status: string; arrivalDate: string | null; germanAddressAt: Date | null; country: string },
  today = berlinToday(),
): DakAddressState | null {
  if (item.germanAddressAt) return "received";
  if (homeAddressIsGerman(item.country) || DAK_ADDRESS_CLOSED_STATUSES.includes(item.status)) return null;
  if (!item.arrivalDate) return "no_date";
  const days = dayNumber(today) - dayNumber(item.arrivalDate);
  if (days < 0) return "upcoming";
  return days >= DAK_ADDRESS_OVERDUE_DAYS ? "overdue" : "pending";
}

/** What the DAK portal shows about the German address of one case. */
export function serializeDakAddress(item: {
  status: string;
  arrivalDate: string | null;
  germanStreet: string | null;
  germanPostalCode: string | null;
  germanCity: string | null;
  germanAddressAt: Date | null;
  addressRemindersSent: number;
  addressReminderSentAt: Date | null;
  country: string;
}) {
  if (!dakAddressReminderEnabled()) return null;
  return {
    state: dakAddressState(item),
    arrivalDate: item.arrivalDate,
    overdueFrom: item.arrivalDate ? addDays(item.arrivalDate, DAK_ADDRESS_OVERDUE_DAYS) : null,
    address: item.germanAddressAt
      ? { street: item.germanStreet ?? "", postalCode: item.germanPostalCode ?? "", city: item.germanCity ?? "", addedAt: item.germanAddressAt.toISOString() }
      : null,
    remindersSent: item.addressRemindersSent,
    lastReminderAt: item.addressReminderSentAt?.toISOString() ?? null,
  };
}

export type DakAddressDto = NonNullable<ReturnType<typeof serializeDakAddress>>;

/**
 * Index of the reminder that is due today (0, 1, 2), or null when none is.
 * A case whose arrival is so long ago that all reminder dates have passed
 * gets no email: it only shows as overdue in the portal.
 */
export function dueReminderIndex(arrivalDate: string, remindersSent: number, today = berlinToday()) {
  const sinceFirst = dayNumber(today) - dayNumber(addDays(arrivalDate, DAK_ADDRESS_FIRST_REMINDER_DAYS));
  if (sinceFirst < 0) return null;
  const slot = Math.floor(sinceFirst / DAK_ADDRESS_REMINDER_INTERVAL_DAYS);
  if (slot >= DAK_ADDRESS_MAX_REMINDERS || remindersSent > slot) return null;
  return slot;
}
