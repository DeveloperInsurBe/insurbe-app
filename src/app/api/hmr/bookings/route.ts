import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { HmrApiError, hmrCustomerError } from "@/lib/hmr/api";
import { hmrBookingEnabled, hmrReturnBaseUrl, startHmrBooking, validateCustomer } from "@/lib/hmr/bookings";
import { QuoteError, validateQuoteInput } from "@/lib/hmr/quotes";

export const maxDuration = 60;

const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

/**
 * Starts a HanseMerkur booking: reserves it at HanseMerkur and returns their
 * secure payment page. Price and product are fetched again on the server.
 */
export async function POST(req: Request) {
  if (!hmrBookingEnabled()) return NextResponse.json({ error: "Not available" }, { status: 404 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) {
    return NextResponse.json({ error: "Too many bookings started. Please wait a few minutes and try again." }, { status: 429 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) ?? {};
    const quote = validateQuoteInput(body.quote ?? {});
    const customer = validateCustomer(body.customer ?? {});
    if (body.acceptedDocuments !== true) throw new QuoteError("Please confirm that you have read the product information and terms.");
    const productId = Number(body.productId);
    const insuranceCompany = String(body.insuranceCompany ?? "");
    if (!Number.isInteger(productId) || !["HMR", "ADVIGON", "HMINT", "BDV"].includes(insuranceCompany)) {
      throw new QuoteError("Please choose an offer again.");
    }

    // Partner / agent who referred the customer (cookie set by the referral link).
    const partnerRef = decodeURIComponent((await cookies()).get("partner_ref")?.value ?? "") || null;

    const result = await startHmrBooking({
      quote,
      productId,
      insuranceCompany,
      customer,
      partnerRef,
      returnBaseUrl: hmrReturnBaseUrl(req.url),
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof QuoteError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof HmrApiError) {
      console.error("HMR BOOKING ERROR:", error.status, error.code, error.field, error.message, error.requestId);
      const { message, customerFixable } = hmrCustomerError(error);
      return NextResponse.json({ error: message }, { status: customerFixable ? 400 : 502 });
    }
    console.error("HMR BOOKING ROUTE ERROR:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
