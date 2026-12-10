import { NextResponse } from "next/server";

import { sendOverdueRequestAlerts } from "@/lib/dak/overdue";

export const maxDuration = 60;

/**
 * Daily job: emails DAK reviewers when an information request is past its due
 * date and the customer has not replied (once per request). Called by Vercel
 * Cron with the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await sendOverdueRequestAlerts());
}
