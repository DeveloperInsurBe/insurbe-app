import { NextResponse } from "next/server";

import { requireDakReviewer } from "@/lib/dak/access";
import { DAK_EMAIL_PREF_SELECT, DAK_EMAIL_PREFS, type DakEmailPrefs } from "@/lib/dak/notificationPrefs";
import { prisma } from "@/lib/prisma";

/** The signed-in reviewer's email preferences. */
export async function GET() {
  const { reviewer, response } = await requireDakReviewer();
  if (response) return response;

  const prefs = await prisma.user.findUnique({ where: { id: reviewer.id }, select: DAK_EMAIL_PREF_SELECT });
  if (!prefs) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ prefs });
}

/** Turns one or more of the reviewer's own emails on or off. */
export async function PATCH(req: Request) {
  const { reviewer, response } = await requireDakReviewer();
  if (response) return response;

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const data: Partial<DakEmailPrefs> = {};
  for (const { column } of DAK_EMAIL_PREFS) {
    if (column in body) {
      if (typeof body[column] !== "boolean") {
        return NextResponse.json({ error: "Invalid setting" }, { status: 400 });
      }
      data[column] = body[column] as boolean;
    }
  }
  if (!Object.keys(data).length) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });

  const prefs = await prisma.user.update({ where: { id: reviewer.id }, data, select: DAK_EMAIL_PREF_SELECT });
  return NextResponse.json({ prefs });
}
