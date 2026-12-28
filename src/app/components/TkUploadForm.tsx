"use client";

import { useRef, useState } from "react";

type Kind = "PASSBILD" | "DOKUMENT";

const MAX_TOTAL = 4 * 1024 * 1024;
const DOC_ACCEPT = ".pdf,.doc,.docx,.jpg,.jpeg,.png,.bmp,.tif,.tiff,.txt";
const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.tif,.tiff";

const photoSize = (file: File) =>
  new Promise<{ width: number; height: number } | null>((resolve) => {
    if (!/^image\/(jpeg|png)$/.test(file.type)) return resolve(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

/**
 * Sends a passport photo or documents to TK for an application TK already
 * has (customer dashboard and admin). `endpoint` is the upload route.
 */
export default function TkUploadForm({
  endpoint,
  needsPhoto,
  onDone,
  compact = false,
}: {
  endpoint: string;
  needsPhoto: boolean;
  onDone?: () => void;
  compact?: boolean;
}) {
  const [kind, setKind] = useState<Kind>(needsPhoto ? "PASSBILD" : "DOKUMENT");
  const [files, setFiles] = useState<File[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Locks at once, before any await, so a double click can't send twice.
  const sending = useRef(false);

  const choose = (list: FileList | null) => {
    setError("");
    setSent(false);
    const picked = Array.from(list ?? []);
    setFiles(kind === "PASSBILD" ? picked.slice(0, 1) : picked.slice(0, 10));
  };

  const send = async () => {
    if (sending.current) return;
    setError("");
    if (!files.length) return setError("Please choose a file.");
    if (files.reduce((sum, file) => sum + file.size, 0) > MAX_TOTAL) {
      return setError("The files are too large. Please keep them under 4 MB in total.");
    }

    sending.current = true;
    setBusy(true);
    try {
      if (kind === "PASSBILD") {
        const size = await photoSize(files[0]);
        if (size && (size.width < 300 || size.height < 400)) {
          setError(`The photo is too small (${size.width}×${size.height} px). TK needs at least 300×400 px.`);
          return;
        }
      }

      const form = new FormData();
      form.append("kind", kind);
      files.forEach((file) => form.append("files", file));
      form.append("comment", comment);

      const response = await fetch(endpoint, { method: "POST", body: form });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error || "The upload failed. Please try again.");
        return;
      }
      setSent(true);
      setFiles([]);
      setComment("");
      if (input.current) input.current.value = "";
      onDone?.();
    } catch {
      setError("The upload failed. Please check your connection and try again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-xl border border-purple-100 bg-[#faf7ff] ${compact ? "p-3" : "p-4"} space-y-3`}>
      <div className="flex flex-wrap gap-2">
        {(["PASSBILD", "DOKUMENT"] as Kind[]).map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setKind(value);
              setFiles([]);
              setError("");
              if (input.current) input.current.value = "";
            }}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              kind === value ? "border-primary bg-primary text-white" : "border-purple-200 bg-white text-primary hover:border-primary"
            }`}
          >
            {value === "PASSBILD" ? "Passport photo" : "Document"}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        {kind === "PASSBILD"
          ? "A recent passport-style photo, JPG or PNG, at least 300×400 px. TK prints it on your health insurance card."
          : "For example your enrolment certificate. PDF, Word, JPG or PNG, up to 4 MB in total."}
      </p>

      <input
        ref={input}
        type="file"
        multiple={kind === "DOKUMENT"}
        accept={kind === "PASSBILD" ? PHOTO_ACCEPT : DOC_ACCEPT}
        onChange={(event) => choose(event.target.files)}
        className="block w-full cursor-pointer text-xs text-gray-700 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-purple-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary hover:file:bg-purple-100"
      />

      <input
        type="text"
        value={comment}
        maxLength={250}
        onChange={(event) => setComment(event.target.value)}
        placeholder="Short note for TK (optional), e.g. Certificate of enrolment"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 outline-none focus:border-primary"
      />

      {error ? <p className="text-xs font-medium text-red-600">{error}</p> : null}
      {sent ? <p className="text-xs font-medium text-green-700">Sent to TK. TK usually updates the status within a few days.</p> : null}

      <button
        type="button"
        onClick={send}
        disabled={busy || !files.length}
        className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6f08b2] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Sending to TK…" : "Send to TK"}
      </button>
    </div>
  );
}

/** Customer dashboard: "Upload to TK" button that opens the form. */
export function TkUploadPanel({
  applicationId,
  needsPhoto,
  lastSentAt,
}: {
  applicationId: string;
  needsPhoto: boolean;
  lastSentAt: string | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="cursor-pointer rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6f08b2]"
        >
          {open ? "Close" : needsPhoto ? "Upload photo for TK" : "Upload document for TK"}
        </button>
        {lastSentAt ? (
          <span className="text-xs text-gray-500">
            Last sent to TK: {new Date(lastSentAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </span>
        ) : null}
      </div>
      {open ? <TkUploadForm endpoint={`/api/customer/tk/documents/${applicationId}`} needsPhoto={needsPhoto} /> : null}
    </div>
  );
}
