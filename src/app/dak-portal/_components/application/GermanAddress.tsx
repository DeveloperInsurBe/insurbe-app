"use client";

import { useState } from "react";
import { CalendarDays, Home, MailCheck } from "lucide-react";
import { toast } from "sonner";

import type { DakAddressState } from "@/lib/dak/addressState";
import { api, fmtDateTime, fmtLongDate, type DakCaseDetail } from "../../_lib/client";
import { Button, Panel } from "../ui";

/* German address reminder (lib/dak/address.ts): pill + card on the application page. */

const PILLS: Record<Exclude<DakAddressState, "upcoming">, { label: string; className: string }> = {
  no_date: { label: "Arrival date missing", className: "bg-slate-100 text-slate-600" },
  pending: { label: "German address pending", className: "bg-amber-50 text-amber-700" },
  overdue: { label: "German address overdue", className: "bg-rose-50 text-rose-600" },
  received: { label: "German address received", className: "bg-emerald-50 text-emerald-700" },
};

/** Small status pill; nothing while the arrival is still ahead or no address is needed. */
export function GermanAddressPill({ state }: { state: DakAddressState | null | undefined }) {
  if (!state || state === "upcoming") return null;
  const pill = PILLS[state];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${pill.className}`}>
      <Home className="h-3 w-3" aria-hidden /> {pill.label}
    </span>
  );
}

const STATE_TEXT: Record<DakAddressState, string> = {
  no_date:
    "Enter the arrival or study start date from the university letter. 7 days after it, the customer is reminded to add their German address.",
  upcoming: "The customer has not arrived yet. 7 days after arrival they are reminded to add their German address.",
  pending: "The customer has arrived. They are reminded by email (up to 3 times) to add their German address.",
  overdue: "All reminders were sent, but the customer has not added a German address yet. Please follow up.",
  received: "The customer added their German address.",
};

/** Shown on active applications too: students usually arrive after the allocation. */
export function GermanAddressCard({ application, onChanged }: { application: DakCaseDetail; onChanged: () => void }) {
  const info = application.germanAddress;
  const [date, setDate] = useState(info?.arrivalDate ?? "");
  const [saving, setSaving] = useState(false);
  if (!info || !info.state) return null;

  const closed = application.status === "Cancelled" || application.status === "Not Eligible";
  const canEdit = !closed && info.state !== "received";
  const changed = date !== (info.arrivalDate ?? "");

  const save = async () => {
    setSaving(true);
    try {
      await api(`/applications/${encodeURIComponent(application.id)}/arrival`, { method: "PATCH", json: { arrivalDate: date || null } });
      toast.success(date ? "Arrival date saved." : "Arrival date removed.");
      onChanged();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel padded className="mt-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-slate-900">German address</h3>
            <GermanAddressPill state={info.state} />
          </div>
          <p className="mt-1.5 max-w-xl text-sm text-slate-500">{STATE_TEXT[info.state]}</p>

          {info.address && (
            <p className="mt-3 text-sm font-medium text-slate-900">
              {info.address.street}, {info.address.postalCode} {info.address.city}
              <span className="ml-2 text-xs font-normal text-slate-400">added {fmtDateTime(info.address.addedAt)}</span>
            </p>
          )}

          {info.remindersSent > 0 && !info.address && (
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <MailCheck className="h-3.5 w-3.5" aria-hidden />
              {info.remindersSent} of 3 reminders sent
              {info.lastReminderAt ? ` · last ${fmtDateTime(info.lastReminderAt)}` : ""}
            </p>
          )}
        </div>

        <div className="shrink-0">
          {canEdit ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-500">Arrival / study start (university letter)</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-900 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-500/10"
                />
              </label>
              <Button variant="primary" onClick={save} disabled={!changed} loading={saving} className="h-10 px-4">
                Save
              </Button>
            </div>
          ) : (
            info.arrivalDate && (
              <p className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                <CalendarDays className="h-4 w-4" aria-hidden /> Arrival {fmtLongDate(info.arrivalDate)}
              </p>
            )
          )}
        </div>
      </div>
    </Panel>
  );
}
