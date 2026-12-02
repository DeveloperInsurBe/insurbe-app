import { NextResponse } from "next/server";

import { getCurrentAdminSession } from "@/lib/adminAccess";
import { isBlockedAccountLeadStatus } from "@/lib/blockedAccount/config";
import { prisma } from "@/lib/prisma";

/** Super Admin: change the status of one blocked account lead. */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const admin = await getCurrentAdminSession();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  if (!isBlockedAccountLeadStatus(body?.status)) return NextResponse.json({ error: "Unknown status" }, { status: 400 });

  const updated = await prisma.blockedAccountLead.updateMany({ where: { id }, data: { status: body.status } });
  if (updated.count !== 1) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
