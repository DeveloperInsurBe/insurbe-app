"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bug, ExternalLink, HelpCircle, Lightbulb, Loader2, Mail, TrendingUp, type LucideIcon } from "lucide-react";

import {
  DAK_FEEDBACK_STATUS_LABEL,
  DAK_FEEDBACK_STATUSES,
  DAK_FEEDBACK_TYPE_LABEL,
  type DakFeedbackStatus,
  type DakFeedbackType,
} from "@/lib/dak/feedback";

export type FeedbackRow = {
  id: string;
  type: DakFeedbackType;
  status: DakFeedbackStatus;
  pageLabel: string | null;
  pagePath: string | null;
  caseNumber: string | null;
  message: string;
  createdAt: string;
  reviewerName: string;
  reviewerEmail: string;
};

const TYPE_STYLE: Record<DakFeedbackType, { icon: LucideIcon; badge: string }> = {
  issue: { icon: Bug, badge: "border-red-200 bg-red-50 text-red-700" },
  improvement: { icon: TrendingUp, badge: "border-violet-200 bg-violet-50 text-violet-700" },
  idea: { icon: Lightbulb, badge: "border-amber-200 bg-amber-50 text-amber-700" },
  question: { icon: HelpCircle, badge: "border-sky-200 bg-sky-50 text-sky-700" },
};

const STATUS_STYLE: Record<DakFeedbackStatus, string> = {
  new: "border-violet-200 bg-violet-50 text-violet-700",
  in_progress: "border-sky-200 bg-sky-50 text-sky-700",
  done: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });

export default function FeedbackClient({ items }: { items: FeedbackRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  const setStatus = async (item: FeedbackRow, status: DakFeedbackStatus) => {
    if (status === item.status) return;
    setBusy(item.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/dak/feedback/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Could not update the feedback");
      router.refresh();
    } catch (updateError) {
      setError((updateError as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-gray-900">No feedback here</p>
        <p className="mt-1 text-xs text-gray-500">Feedback DAK reviewers send with the Feedback button appears here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {items.map((item) => {
        const { icon: Icon, badge } = TYPE_STYLE[item.type];
        return (
          <article key={item.id} className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge}`}>
                    <Icon className="h-3 w-3" aria-hidden />
                    {DAK_FEEDBACK_TYPE_LABEL[item.type]}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[item.status]}`}>
                    {DAK_FEEDBACK_STATUS_LABEL[item.status]}
                  </span>
                  <span className="text-sm font-bold text-gray-900">
                    {item.pageLabel ? item.pageLabel : "Whole portal"}
                  </span>
                  {item.caseNumber ? (
                    <Link
                      href={`/admin/dak/${encodeURIComponent(item.caseNumber)}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#820ad1] hover:underline"
                    >
                      Open application <ExternalLink className="h-3 w-3" aria-hidden />
                    </Link>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  {item.reviewerName} · {item.reviewerEmail} · {formatDate(item.createdAt)}
                  {item.pagePath && item.pageLabel !== item.pagePath ? ` · ${item.pagePath}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={`mailto:${item.reviewerEmail}?subject=${encodeURIComponent(
                    `Re: Your feedback (${DAK_FEEDBACK_TYPE_LABEL[item.type]})`,
                  )}`}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  <Mail className="h-3.5 w-3.5" /> Reply
                </a>
                <label className="sr-only" htmlFor={`feedback-status-${item.id}`}>
                  Status
                </label>
                <div className="relative">
                  <select
                    id={`feedback-status-${item.id}`}
                    value={item.status}
                    disabled={busy === item.id}
                    onChange={(event) => setStatus(item, event.target.value as DakFeedbackStatus)}
                    className="h-8 rounded-lg border border-gray-200 bg-white pl-2.5 pr-8 text-xs font-semibold text-gray-700 disabled:opacity-60"
                  >
                    {DAK_FEEDBACK_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {DAK_FEEDBACK_STATUS_LABEL[status]}
                      </option>
                    ))}
                  </select>
                  {busy === item.id ? (
                    <Loader2 className="pointer-events-none absolute right-7 top-2 h-4 w-4 animate-spin text-gray-400" />
                  ) : null}
                </div>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-800">{item.message}</p>
          </article>
        );
      })}
    </div>
  );
}
