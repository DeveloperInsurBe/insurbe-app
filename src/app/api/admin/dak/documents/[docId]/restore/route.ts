import { NextResponse } from "next/server";

import { getCurrentAdminSession } from "@/lib/adminAccess";
import { prisma } from "@/lib/prisma";

/** Admin: brings back a document a DAK reviewer deleted (soft delete). */
export async function POST(_req: Request, context: { params: Promise<{ docId: string }> }) {
  const session = await getCurrentAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { docId } = await context.params;
    const document = await prisma.dakDocument.findUnique({ where: { id: docId }, select: { caseId: true, name: true } });
    if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    const restored = await prisma.dakDocument.updateMany({
      where: { id: docId, deletedAt: { not: null } },
      data: { deletedAt: null, deletedBy: null, deleteReason: null },
    });
    if (restored.count === 1) {
      await prisma.dakEvent.create({
        data: {
          caseId: document.caseId,
          event: `Document restored — ${document.name}`,
          actorType: "system",
          actorName: session.user?.name || "InsurBe admin",
        },
      });
    }
    return NextResponse.json({ restored: true });
  } catch (error) {
    console.error("ADMIN DAK DOCUMENT RESTORE ERROR:", error);
    return NextResponse.json({ error: "Could not restore the document" }, { status: 500 });
  }
}
