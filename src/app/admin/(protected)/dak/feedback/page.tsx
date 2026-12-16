import { reviewerDisplayName } from "@/lib/dak/access";
import {
  DAK_FEEDBACK_TYPE_LABEL,
  DAK_FEEDBACK_TYPES,
  dakFeedbackCaseNumber,
  isDakFeedbackStatus,
  isDakFeedbackType,
} from "@/lib/dak/feedback";
import { prisma } from "@/lib/prisma";
import { FilterGroup } from "../../adminUi";
import { periodHref } from "../../partners/publicInsurance";
import { DakHeader, openTicketCount } from "../shared";
import FeedbackClient, { type FeedbackRow } from "./FeedbackClient";

export const dynamic = "force-dynamic";

const SHOW = ["open", "new", "in_progress", "done", "everything"] as const;
type Show = (typeof SHOW)[number];

export default async function AdminDakFeedbackPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; type?: string }>;
}) {
  const { show: showParam, type: typeParam } = await searchParams;
  const show: Show = (SHOW as readonly string[]).includes(showParam ?? "") ? (showParam as Show) : "open";
  const type = isDakFeedbackType(typeParam) ? typeParam : "any";

  const [items, tickets] = await Promise.all([
    prisma.dakFeedback.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    openTicketCount(),
  ]);
  const reviewers = await prisma.user.findMany({
    where: { id: { in: [...new Set(items.map((item) => item.reviewerId))] } },
    select: { id: true, firstName: true, lastName: true },
  });
  const names = new Map(reviewers.map((user) => [user.id, reviewerDisplayName(user)]));

  const count = (status: string) => items.filter((item) => item.status === status).length;
  const byShow = items.filter((item) =>
    show === "everything" ? true : show === "open" ? item.status !== "done" : item.status === show,
  );

  const rows: FeedbackRow[] = byShow
    .filter((item) => type === "any" || item.type === type)
    .map((item) => ({
      id: item.id,
      type: isDakFeedbackType(item.type) ? item.type : "question",
      status: isDakFeedbackStatus(item.status) ? item.status : "new",
      pageLabel: item.pagePath ? item.pageLabel || item.pagePath : null,
      pagePath: item.pagePath,
      caseNumber: dakFeedbackCaseNumber(item.pagePath),
      message: item.message,
      createdAt: item.createdAt.toISOString(),
      reviewerName: names.get(item.reviewerId) ?? "DAK Reviewer",
      reviewerEmail: item.reviewerEmail,
    }));

  const href = (params: { show?: string; type?: string }) =>
    periodHref("/admin/dak/feedback", {
      show: (params.show ?? show) === "open" ? undefined : (params.show ?? show),
      type: (params.type ?? type) === "any" ? undefined : (params.type ?? type),
    });

  return (
    <div className="min-w-0 space-y-4">
      <DakHeader
        active="feedback"
        title="DAK portal feedback"
        subtitle="Issues, improvements, ideas and questions DAK reviewers sent with the Feedback button."
        badges={{ support: tickets, feedback: count("new") }}
      />

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:p-4 lg:flex-row lg:flex-wrap lg:items-center lg:gap-6">
        <FilterGroup
          label="Show"
          options={[
            { value: "open", label: "Open", count: items.length - count("done"), dot: "bg-amber-500" },
            { value: "new", label: "New", count: count("new"), dot: "bg-violet-500" },
            { value: "in_progress", label: "In progress", count: count("in_progress"), dot: "bg-sky-500" },
            { value: "done", label: "Done", count: count("done"), dot: "bg-emerald-500" },
            { value: "everything", label: "All", count: items.length },
          ]}
          active={show}
          hrefFor={(value) => href({ show: value })}
        />
        <FilterGroup
          label="Type"
          options={[
            { value: "any", label: "All types", count: byShow.length },
            ...DAK_FEEDBACK_TYPES.map((value) => ({
              value,
              label: DAK_FEEDBACK_TYPE_LABEL[value],
              count: byShow.filter((item) => item.type === value).length,
            })),
          ]}
          active={type}
          hrefFor={(value) => href({ type: value })}
        />
      </div>

      <FeedbackClient items={rows} />
    </div>
  );
}
