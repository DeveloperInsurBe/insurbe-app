/**
 * Live HanseMerkur price for the HMR card on Compare Plans (insurance journey).
 *
 * The journey does not ask for travel dates, so the quote uses a standard
 * case: cover starts in 7 days and lasts 12 months. The card shows the
 * cheapest matching product as an approximate monthly price.
 *
 * Uses /api/hmr/quotes, which answers 404 while HMR_API_ENABLED is off; the
 * card then keeps its "€..." placeholder, exactly as before.
 */

const START_IN_DAYS = 7;
const MONTHS = 12;

/** Journey card id -> HanseMerkur product (slug from /api/hmr/quotes). */
const CARD_SLUG: Record<string, "young-travel" | "foreign-guests"> = {
  "hansemerkur-young-travel": "young-travel",
  "hansemerkur-incoming": "foreign-guests",
};

export const isHmrJourneyCard = (id: string) => id in CARD_SLUG;

type QuoteProduct = {
  premium: number;
  addOn: boolean;
  slug: string | null;
  contractBegin: string;
  contractEnd: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_MONTH = 365 / 12;

/**
 * Premium per month. HanseMerkur may offer a shorter contract than asked for
 * (e.g. foreign guests: 93 days), so the price is spread over the contract's
 * own length, not over 12 months.
 */
function monthlyPremium(product: QuoteProduct): number | null {
  const days = (Date.parse(product.contractEnd) - Date.parse(product.contractBegin)) / DAY_MS;
  const months = Number.isFinite(days) && days >= 1 ? days / DAYS_PER_MONTH : MONTHS;
  const monthly = product.premium / months;
  return Number.isFinite(monthly) && monthly > 0 ? Math.round(monthly * 100) / 100 : null;
}

const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** Employment answer from the journey -> HanseMerkur travel reason. */
function reasonFor(employmentStatus: string | null | undefined) {
  const value = (employmentStatus ?? "").trim().toLowerCase();
  if (/au pair|work\s*(and|&)\s*travel/.test(value)) return "VACATION";
  if (value.includes("student")) return "STUDENT_PRIVATE";
  if (value.includes("self") || value.includes("freelance")) return "VACATION";
  if (value.includes("employ")) return "BUSINESS";
  return "VACATION";
}

/** Country name chosen in the journey -> ISO 3166-1 alpha-2 code. */
function countryCode(name: string | null | undefined): string | null {
  const wanted = (name ?? "").trim().toLowerCase();
  if (!wanted) return null;

  // 1. The journey's own country list (cached by the country step).
  try {
    const cached = JSON.parse(localStorage.getItem("countries_cache_v2") ?? "null") as {
      data?: { name?: { common?: string }; cca2?: string }[];
    } | null;
    const hit = cached?.data?.find((item) => item?.name?.common?.trim().toLowerCase() === wanted);
    if (hit?.cca2 && /^[A-Z]{2}$/i.test(hit.cca2)) return hit.cca2.toUpperCase();
  } catch {
    // fall through
  }

  // 2. The browser's own country names.
  try {
    const names = new Intl.DisplayNames(["en"], { type: "region" });
    for (let a = 65; a <= 90; a++) {
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        if (names.of(code)?.toLowerCase() === wanted) return code;
      }
    }
  } catch {
    // no Intl.DisplayNames
  }
  return null;
}

/**
 * Approximate monthly HanseMerkur premium for a journey card, or null when
 * there is no price (API off, missing details, no offer, network error).
 */
export async function fetchHmrJourneyPremium(
  cardId: string,
  journey: { dob?: string | null; selectedCountry?: string | null; employmentStatus?: string | null },
): Promise<number | null> {
  const slug = CARD_SLUG[cardId];
  const country = countryCode(journey.selectedCountry);
  const year = Number.parseInt(journey.dob ?? "", 10);
  if (!slug || !country || !Number.isFinite(year)) return null;

  const start = new Date();
  start.setDate(start.getDate() + START_IN_DAYS);
  const end = new Date(start);
  end.setMonth(end.getMonth() + MONTHS);
  end.setDate(end.getDate() - 1);

  try {
    const response = await fetch("/api/hmr/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        // The journey only asks for the birth year (same as the Hallesche quote).
        birthDate: `${year}-01-01`,
        arrivalDate: isoDate(start),
        startDate: isoDate(start),
        endDate: isoDate(end),
        countryOfResidence: country,
        reason: reasonFor(journey.employmentStatus),
      }),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { products?: QuoteProduct[] };
    const prices = (data.products ?? [])
      .filter((product) => product.slug === slug && !product.addOn && product.premium > 0)
      .map(monthlyPremium)
      .filter((value): value is number => value != null);
    return prices.length ? Math.min(...prices) : null;
  } catch {
    return null;
  }
}
