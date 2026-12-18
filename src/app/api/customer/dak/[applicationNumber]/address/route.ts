import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/authOptions";
import { saveDakGermanAddress, validateGermanAddress } from "@/lib/dak/address";
import { dakAddressReminderEnabled } from "@/lib/dak/addressState";
import { DakTransitionError } from "@/lib/dak/cases";
import { dakCustomerPortalEnabled, findCustomerDakCase } from "@/lib/dak/customer";

/** German address reminder: the customer adds or corrects their German address. */
export async function POST(req: Request, context: { params: Promise<{ applicationNumber: string }> }) {
  if (!dakCustomerPortalEnabled() || !dakAddressReminderEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { applicationNumber } = await context.params;
    const body = await req.json().catch(() => ({}));
    const { address, error } = validateGermanAddress(body ?? {});
    if (!address) return NextResponse.json({ error }, { status: 400 });

    const item = await findCustomerDakCase(session.user.email, decodeURIComponent(applicationNumber));
    if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

    await saveDakGermanAddress(item, address);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof DakTransitionError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("CUSTOMER DAK ADDRESS ERROR:", error);
    return NextResponse.json({ error: "Your address could not be saved. Please try again." }, { status: 500 });
  }
}
