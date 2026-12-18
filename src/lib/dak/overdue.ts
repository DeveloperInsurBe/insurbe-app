import { prisma } from "../prisma";
import { applicantFromPayload } from "./cases";
import { notifyDakReviewers } from "./notify";
import { DAK_FINAL_STATUSES } from "./statuses";

/**
 * Daily job: tells the reviewers (who have this email switched on) once per
 * information request when its due date has passed and the customer has not
 * replied. One email per application, even if several requests are overdue.
 * A request is claimed first (overdueNotifiedAt), so a request is never
 * reported twice, also when two runs overlap.
 */
export async function sendOverdueRequestAlerts({ limit = 200, now = new Date() } = {}) {
  const requests = await prisma.dakInfoRequest.findMany({
    where: {
      status: "open",
      // dueDate is stored as the end of the due day in Germany.
      dueDate: { not: null, lt: now },
      overdueNotifiedAt: null,
      case: { status: { notIn: DAK_FINAL_STATUSES } },
    },
    select: {
      id: true,
      case: { select: { caseNumber: true, insuranceApplication: { select: { payload: true } } } },
    },
    orderBy: { dueDate: "asc" },
    take: limit,
  });

  const byCase = new Map<string, { applicantName: string; ids: string[] }>();
  for (const request of requests) {
    const caseNumber = request.case.caseNumber;
    const entry = byCase.get(caseNumber) ?? {
      applicantName: applicantFromPayload(request.case.insuranceApplication.payload).name || "Customer",
      ids: [],
    };
    entry.ids.push(request.id);
    byCase.set(caseNumber, entry);
  }

  let applications = 0;
  let emailsSent = 0;
  for (const [caseNumber, { applicantName, ids }] of byCase) {
    const claimed = await prisma.dakInfoRequest.updateMany({
      where: { id: { in: ids }, overdueNotifiedAt: null, status: "open" },
      data: { overdueNotifiedAt: now },
    });
    if (claimed.count === 0) continue;
    applications++;
    // notifyDakReviewers never throws and skips reviewers who turned this off.
    emailsSent += await notifyDakReviewers({ kind: "request_overdue", caseNumber, applicantName });
  }

  return { overdueRequests: requests.length, applications, emailsSent };
}
