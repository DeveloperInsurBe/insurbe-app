import { NextResponse } from "next/server";

import { setDakArrivalDate } from "@/lib/dak/address";
import { dakAddressReminderEnabled } from "@/lib/dak/addressState";
import { requireDakReviewer } from "@/lib/dak/access";
import { DakTransitionError } from "@/lib/dak/cases";

/** German address reminder: the reviewer sets or clears the arrival / study start date. */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!dakAddressReminderEnabled()) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { reviewer, response } = await requireDakReviewer();
  if (response) return response;

  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const value = typeof body?.arrivalDate === "string" ? body.arrivalDate.trim() : "";
    await setDakArrivalDate(decodeURIComponent(id), value || null, reviewer);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DakTransitionError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("DAK ARRIVAL DATE ERROR:", error);
    return NextResponse.json({ error: "The date could not be saved. Please try again." }, { status: 500 });
  }
}
