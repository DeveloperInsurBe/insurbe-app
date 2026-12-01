import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { BlockedAccountLeadError, createBlockedAccountLead, validateBlockedAccountLead } from "@/lib/blockedAccount/leads";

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

/** Blocked account lead form on insurbe.com/blocked-account. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (tooMany(ip)) {
    return NextResponse.json({ error: "Too many requests. Please wait a few minutes and try again." }, { status: 429 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) ?? {};
    // Honeypot: real visitors never fill the hidden "website" field.
    if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });
    const input = validateBlockedAccountLead(body);
    const partnerRef = decodeURIComponent((await cookies()).get("partner_ref")?.value ?? "") || null;
    await createBlockedAccountLead(input, partnerRef);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof BlockedAccountLeadError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("BLOCKED ACCOUNT LEAD ERROR:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
