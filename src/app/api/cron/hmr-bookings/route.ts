import { NextResponse } from "next/server";

import { checkOpenHmrBookings, hmrBookingEnabled } from "@/lib/hmr/bookings";

export const maxDuration = 60;

/**
 * Scheduled job: confirms HanseMerkur bookings that were paid although the
 * customer never returned to our page. Called by Vercel Cron with the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!hmrBookingEnabled()) return NextResponse.json({ skipped: "HMR booking is off" });
  return NextResponse.json(await checkOpenHmrBookings());
}
