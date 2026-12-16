import { NextResponse } from "next/server";

import { requireDakReviewer } from "@/lib/dak/access";
import { sendDakFeedbackEmail } from "@/lib/dak/emails";
import {
  cleanDakPagePath,
  DAK_FEEDBACK_HOURLY_LIMIT,
  DAK_FEEDBACK_MAX_MESSAGE,
  isDakFeedbackScope,
  isDakFeedbackType,
} from "@/lib/dak/feedback";
import { prisma } from "@/lib/prisma";

/** Saves feedback from the portal's Feedback button and tells the InsurBe team by email. */
export async function POST(req: Request) {
  const { reviewer, response } = await requireDakReviewer();
  if (response) return response;

  const body = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const type = body.type;
  const scope = body.scope;
  const message = String(body.message || "").trim();

  if (!isDakFeedbackType(type)) return NextResponse.json({ error: "Please choose a feedback type." }, { status: 400 });
  if (!isDakFeedbackScope(scope)) return NextResponse.json({ error: "Please choose what the feedback is about." }, { status: 400 });
  if (!message) return NextResponse.json({ error: "Please write your feedback." }, { status: 400 });
  if (message.length > DAK_FEEDBACK_MAX_MESSAGE) {
    return NextResponse.json({ error: `Please keep your feedback under ${DAK_FEEDBACK_MAX_MESSAGE} characters.` }, { status: 400 });
  }

  const recent = await prisma.dakFeedback.count({
    where: { reviewerId: reviewer.id, createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  if (recent >= DAK_FEEDBACK_HOURLY_LIMIT) {
    return NextResponse.json({ error: "You have sent a lot of feedback in the last hour. Please try again later." }, { status: 429 });
  }

  // The page is only kept for feedback about that page.
  const pagePath = scope === "page" ? cleanDakPagePath(body.pagePath) : null;
  const pageLabel = pagePath ? String(body.pageLabel || "").trim().slice(0, 100) || null : null;

  const feedback = await prisma.dakFeedback.create({
    data: { reviewerId: reviewer.id, reviewerEmail: reviewer.email, type, scope, pagePath, pageLabel, message },
  });

  let emailSent = false;
  try {
    await sendDakFeedbackEmail({
      reviewerName: reviewer.name,
      reviewerEmail: reviewer.email,
      type,
      pagePath,
      pageLabel,
      message,
    });
    emailSent = true;
  } catch (error) {
    console.error("DAK PORTAL FEEDBACK EMAIL FAILED:", feedback.id, error);
  }

  return NextResponse.json({ id: feedback.id, emailSent });
}
