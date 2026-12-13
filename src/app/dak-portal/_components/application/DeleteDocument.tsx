"use client";

import { type FormEvent, useEffect, useState } from "react";
import { AlertCircle, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { DAK_DELETE_REASONS } from "@/lib/dak/statuses";
import { api, fileKind, fmtSize, type DakDocumentDto } from "../../_lib/client";
import { Button, FormField, inputClass, SlideOver } from "../ui";

const FORM_ID = "dak-delete-document-form";

/** Round trash button next to View / Download. */
export function DeleteDocumentButton({ document, onClick }: { document: DakDocumentDto; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Delete ${document.name}`}
      title="Delete"
      className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
    >
      <Trash2 className="h-4 w-4" aria-hidden />
    </button>
  );
}

/** Asks for the reason, then deletes the document (soft delete, an admin can restore it). */
export function DeleteDocumentDrawer({
  document,
  subtitle,
  onClose,
  onDeleted,
}: {
  document: DakDocumentDto | null;
  subtitle?: string;
  onClose: () => void;
  onDeleted: (id: string) => void;
}) {
  const [reason, setReason] = useState<string>(DAK_DELETE_REASONS[0]);
  const [details, setDetails] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Fresh form for every document.
  useEffect(() => {
    if (!document) return;
    setReason(DAK_DELETE_REASONS[0]);
    setDetails("");
    setSaving(false);
    setError("");
  }, [document]);

  const other = reason === "Other";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!document) return;
    if (other && !details.trim()) return setError("Please describe why the document is deleted.");
    setError("");
    setSaving(true);
    try {
      const text = other ? details.trim() : [reason, details.trim()].filter(Boolean).join(" — ");
      await api(`/documents/${document.id}`, { method: "DELETE", json: { reason: text } });
      toast.success("Document deleted");
      onDeleted(document.id);
    } catch (deleteError) {
      setError((deleteError as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOver
      open={!!document}
      onClose={onClose}
      title="Delete document"
      subtitle={subtitle}
      footer={
        document && (
          <>
            <Button onClick={onClose} className="h-12 w-full">
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} variant="danger" loading={saving} className="h-12 w-full">
              Delete document
            </Button>
          </>
        )
      }
    >
      {document && (
        <form id={FORM_ID} onSubmit={submit} className="space-y-6">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-3">
            <FileText className="h-5 w-5 shrink-0 text-violet-600" aria-hidden />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-900" title={document.name}>
                {document.name}
              </p>
              <p className="text-xs text-slate-500">
                {fileKind(document.mimeType)} · {fmtSize(document.size)}
              </p>
            </div>
          </div>

          <div className="flex gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm leading-6 text-rose-800">
            <AlertCircle className="mt-1 h-4 w-4 shrink-0" aria-hidden />
            <p>
              The document will be removed from the portal for everyone. The deletion and your reason are recorded in the
              application timeline. If it was deleted by mistake, InsurBe support can restore it.
            </p>
          </div>

          <FormField id="dak-delete-reason" label="Reason" required>
            <select
              id="dak-delete-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className={`${inputClass} h-11 cursor-pointer`}
            >
              {DAK_DELETE_REASONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="dak-delete-details" label={other ? "Details" : "Details (optional)"} required={other}>
            <textarea
              id="dak-delete-details"
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="e.g. The customer uploaded the passport twice…"
              rows={4}
              maxLength={400}
              className={`${inputClass} py-3`}
            />
          </FormField>

          {error && (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden /> {error}
            </p>
          )}
        </form>
      )}
    </SlideOver>
  );
}
