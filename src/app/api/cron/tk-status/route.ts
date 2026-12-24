import { NextResponse } from "next/server";

import { syncTkStatuses, tkStatusSyncEnabled } from "@/lib/tk/status";

export const maxDuration = 60;

/**
 * Scheduled job: asks TK for the status of submitted TK applications
 * (membership, commission, open actions). Called by Vercel Cron with the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!tkStatusSyncEnabled()) return NextResponse.json({ skipped: "TK status sync is off" });
  return NextResponse.json(await syncTkStatuses());
}
