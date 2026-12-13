"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";

/** Brings back a document a DAK reviewer deleted. */
export default function RestoreDocumentButton({ docId, name }: { docId: string; name: string }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const restore = async () => {
    setSaving(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/dak/documents/${docId}/restore`, { method: "POST" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.error || "Could not restore the document");
      }
      router.refresh();
    } catch (restoreError) {
      setError((restoreError as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <span className="flex items-center gap-2">
      {error && <span className="text-[11px] text-red-600">{error}</span>}
      <button
        type="button"
        onClick={restore}
        disabled={saving}
        aria-label={`Restore ${name}`}
        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 text-xs font-semibold text-gray-700 hover:border-[#820ad1] hover:text-[#820ad1] disabled:opacity-60"
      >
        <RotateCcw className="h-3.5 w-3.5" /> {saving ? "Restoring…" : "Restore"}
      </button>
    </span>
  );
}
