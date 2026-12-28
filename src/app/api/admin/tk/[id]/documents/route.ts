import { NextResponse } from "next/server";

import { getCurrentAdminSession } from "@/lib/adminAccess";
import { readTkUploadForm, TkUploadError, uploadTkDocuments } from "@/lib/tk/documents";

export const maxDuration = 60;

/** Admin sends a passport photo or documents to TK on the customer's behalf. */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getCurrentAdminSession();
  if (!session?.user?.email) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const { files, comment } = await readTkUploadForm(req);
    const upload = await uploadTkDocuments({ applicationId: id, files, comment, adminEmail: session.user.email });
    return NextResponse.json({ upload });
  } catch (error) {
    if (error instanceof TkUploadError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("ADMIN TK UPLOAD ERROR:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
