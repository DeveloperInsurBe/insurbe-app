/**
 * Hand-over from the insurance journey (Compare Plans) to the HanseMerkur
 * price form on /products/incomingvisaseakers: the journey answers fill the
 * form, so the customer only adds the full date of birth and can book.
 *
 * Kept in sessionStorage (this tab only) and read once.
 */

export type HmrJourneySlug = "young-travel" | "foreign-guests";

export type HmrJourneyPrefill = {
  slug: HmrJourneySlug;
  /** ISO 3166-1 alpha-2, null when the journey country could not be matched */
  countryOfResidence: string | null;
  reason: string;
  /** YYYY-MM-DD, the same standard case the card price was calculated for */
  startDate: string;
  endDate: string;
  /** The journey only asks for the birth year */
  birthYear: number | null;
  savedAt: number;
};

const KEY = "insurbe.hmrJourneyPrefill";
/** Ignore a hand-over that is older than this (e.g. an old tab). */
const MAX_AGE_MS = 60 * 60 * 1000;

const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function saveHmrJourneyPrefill(prefill: Omit<HmrJourneyPrefill, "savedAt">) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...prefill, savedAt: Date.now() }));
  } catch {
    // Storage blocked: the form simply starts empty.
  }
}

/** Reads the hand-over once (it is removed), or null when there is none or it is not valid. */
export function takeHmrJourneyPrefill(): HmrJourneyPrefill | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const value = JSON.parse(raw) as Partial<HmrJourneyPrefill>;
    if (value.slug !== "young-travel" && value.slug !== "foreign-guests") return null;
    if (!isDate(value.startDate) || !isDate(value.endDate) || typeof value.reason !== "string") return null;
    if (typeof value.savedAt !== "number" || Date.now() - value.savedAt > MAX_AGE_MS) return null;
    return {
      slug: value.slug,
      countryOfResidence:
        typeof value.countryOfResidence === "string" && /^[A-Z]{2}$/.test(value.countryOfResidence)
          ? value.countryOfResidence
          : null,
      reason: value.reason,
      startDate: value.startDate,
      endDate: value.endDate,
      birthYear: typeof value.birthYear === "number" && Number.isFinite(value.birthYear) ? value.birthYear : null,
      savedAt: value.savedAt,
    };
  } catch {
    return null;
  }
}
