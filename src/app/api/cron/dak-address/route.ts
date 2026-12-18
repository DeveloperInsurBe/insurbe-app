import { NextResponse } from "next/server";

import { sendDueDakAddressReminders } from "@/lib/dak/address";
import { dakAddressReminderEnabled } from "@/lib/dak/addressState";

export const maxDuration = 60;

/**
 * Daily job for the DAK German address reminder: emails customers whose
 * reminder is due (7, 14 and 21 days after arrival). Called by Vercel Cron
 * with the CRON_SECRET.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!dakAddressReminderEnabled()) return NextResponse.json({ skipped: "DAK_ADDRESS_REMINDER is off" });

  return NextResponse.json(await sendDueDakAddressReminders());
}
