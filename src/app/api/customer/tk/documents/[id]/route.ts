import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/authOptions";
import { readTkUploadForm, TkUploadError, uploadTkDocuments } from "@/lib/tk/documents";

export const maxDuration = 60;

/** Customer sends a passport photo or documents TK asked for to TK. */
export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ error: "Please log in again." }, { status: 401 });

  try {
    const { id } = await context.params;
    const { files, comment } = await readTkUploadForm(req);
    const upload = await uploadTkDocuments({ applicationId: id, files, comment, customerEmail: session.user.email });
    return NextResponse.json({ upload });
  } catch (error) {
    if (error instanceof TkUploadError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error("CUSTOMER TK UPLOAD ERROR:", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
