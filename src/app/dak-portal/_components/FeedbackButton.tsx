"use client";

import { type FormEvent, useEffect, useState } from "react";
import { AlertCircle, Bug, HelpCircle, Lightbulb, MessageSquarePlus, TrendingUp, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import {
  DAK_FEEDBACK_MAX_MESSAGE,
  DAK_FEEDBACK_TYPE_LABEL,
  type DakFeedbackScope,
  type DakFeedbackType,
} from "@/lib/dak/feedback";
import { api } from "../_lib/client";
import { Button, FormField, inputClass, SlideOver } from "./ui";

const FORM_ID = "dak-feedback-form";

const TYPES: { value: DakFeedbackType; icon: LucideIcon; hint: string }[] = [
  { value: "issue", icon: Bug, hint: "Something does not work" },
  { value: "improvement", icon: TrendingUp, hint: "Make something better" },
  { value: "idea", icon: Lightbulb, hint: "Something new" },
  { value: "question", icon: HelpCircle, hint: "Ask us anything" },
];

/**
 * Floating "Feedback" button on every portal page. Opens a short form:
 * what it is about (this page / whole portal), the type and a comment.
 */
export default function FeedbackButton({ pagePath, pageLabel }: { pagePath: string; pageLabel: string }) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<DakFeedbackScope>("page");
  const [type, setType] = useState<DakFeedbackType>("issue");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  // The page is taken when the form opens, so navigating behind it changes nothing.
  const [page, setPage] = useState({ path: pagePath, label: pageLabel });
  useEffect(() => {
    if (open) return;
    setPage({ path: pagePath, label: pageLabel });
    setError("");
  }, [open, pagePath, pageLabel]);

  const close = () => {
    if (!sending) setOpen(false);
  };

  const reset = () => {
    setScope("page");
    setType("issue");
    setMessage("");
    setError("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const text = message.trim();
    if (!text) {
      setError("Please write your feedback.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await api("/feedback", {
        method: "POST",
        json: { type, scope, message: text, pagePath: page.path, pageLabel: page.label },
      });
      toast.success("Thank you! Your feedback was sent to the InsurBe team.");
      setOpen(false);
      reset();
    } catch (sendError) {
      setError((sendError as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group fixed bottom-24 right-4 z-40 flex h-12 cursor-pointer items-center rounded-full bg-gradient-to-b from-[#8b2be2] to-[#7419c9] px-3.5 text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(124,31,214,0.7)] transition-[filter,box-shadow] hover:brightness-110 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/30 sm:right-6 lg:bottom-6"
        aria-label="Send feedback"
      >
        <MessageSquarePlus className="h-5 w-5 shrink-0" aria-hidden />
        {/* Icon only; the label slides out on hover / keyboard focus. */}
        <span
          aria-hidden
          className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 transition-all duration-300 ease-out group-hover:ml-2 group-hover:max-w-[96px] group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:max-w-[96px] group-focus-visible:opacity-100 motion-reduce:transition-none"
        >
          Feedback
        </span>
      </button>

      <SlideOver
        open={open}
        onClose={close}
        title="Send feedback"
        subtitle="Tell us what does not work, what could be better, or ask a question."
        footer={
          <>
            <Button onClick={close} disabled={sending} className="cursor-pointer">
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} variant="primary" loading={sending} className="cursor-pointer">
              Send feedback
            </Button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={submit} className="space-y-6">
          <fieldset>
            <legend className="mb-2 block text-sm font-semibold text-slate-900">What is it about?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  { value: "page", title: "This page", text: page.label },
                  { value: "portal", title: "The whole portal", text: "General feedback" },
                ] as const
              ).map((option) => (
                <label
                  key={option.value}
                  className={`flex cursor-pointer flex-col rounded-xl border px-3.5 py-3 transition ${
                    scope === option.value
                      ? "border-violet-400 bg-violet-50/60 ring-4 ring-violet-500/10"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="dak-feedback-scope"
                    value={option.value}
                    checked={scope === option.value}
                    onChange={() => setScope(option.value)}
                    className="sr-only"
                  />
                  <span className="text-sm font-semibold text-slate-900">{option.title}</span>
                  <span className="truncate text-xs text-slate-500">{option.text}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 block text-sm font-semibold text-slate-900">Type</legend>
            <div className="grid grid-cols-2 gap-2">
              {TYPES.map(({ value, icon: Icon, hint }) => (
                <label
                  key={value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3.5 py-3 transition ${
                    type === value
                      ? "border-violet-400 bg-violet-50/60 ring-4 ring-violet-500/10"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="dak-feedback-type"
                    value={value}
                    checked={type === value}
                    onChange={() => setType(value)}
                    className="sr-only"
                  />
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${type === value ? "text-violet-600" : "text-slate-400"}`} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">{DAK_FEEDBACK_TYPE_LABEL[value]}</span>
                    <span className="block text-xs text-slate-500">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormField
            id="dak-feedback-message"
            label="Your feedback"
            required
            hint={`${message.length} / ${DAK_FEEDBACK_MAX_MESSAGE}`}
          >
            <textarea
              id="dak-feedback-message"
              rows={6}
              maxLength={DAK_FEEDBACK_MAX_MESSAGE}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="What happened, or what would help you?"
              className={`${inputClass} resize-y py-3`}
            />
          </FormField>

          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Please do not enter personal data of customers (names, dates of birth, insurance numbers). If it is about one
            application, choose &quot;This page&quot; on that application – we see which one it is.
          </p>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
              {error}
            </p>
          )}
        </form>
      </SlideOver>
    </>
  );
}
