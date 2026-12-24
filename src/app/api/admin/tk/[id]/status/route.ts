import { NextResponse } from "next/server";

import { getCurrentAdminSession } from "@/lib/adminAccess";
import { prisma } from "@/lib/prisma";
import { syncTkStatuses, tkStatusSyncEnabled } from "@/lib/tk/status";

export const maxDuration = 60;

/** Admin "Check now": asks TK for the current status of one TK application. */
export async function POST(_req: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!tkStatusSyncEnabled()) {
    return NextResponse.json({ error: "TK status check is switched off" }, { status: 404 });
  }

  const { id } = await context.params;
  const result = await syncTkStatuses({ ids: [id] });
  if (result.failed) return NextResponse.json({ error: "TK did not answer. Please try again later." }, { status: 502 });
  if (!result.checked) {
    return NextResponse.json({ error: "This application has no TK reference to check." }, { status: 404 });
  }

  const row = await prisma.insuranceApplication.findUnique({ where: { id }, select: { payload: true } });
  return NextResponse.json({ tkStatus: (row?.payload as { tkStatus?: unknown } | null)?.tkStatus ?? null });
}
