import { NextResponse } from "next/server";

import { getCurrentAdminSession } from "@/lib/adminAccess";
import { isDakFeedbackStatus } from "@/lib/dak/feedback";
import { prisma } from "@/lib/prisma";

/** Admin: sets DAK portal feedback to New, In progress or Done. */
export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await getCurrentAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const status = body?.status;
  if (!isDakFeedbackStatus(status)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  const updated = await prisma.dakFeedback.updateMany({ where: { id }, data: { status } });
  if (!updated.count) return NextResponse.json({ error: "Feedback not found" }, { status: 404 });
  return NextResponse.json({ status });
}
