import { Prisma } from "@prisma/client";

import {
  getTkEnvironment,
  submitTkDocuments,
  TkApiError,
  type TkAttachment,
  type TkMessage,
} from "@/app/providers/tkApi/client";
import { prisma } from "../prisma";
import { isTkStatusFinal, type TkStatus } from "./status";

/**
 * SEND DOCUMENTS TO TK AFTER SUBMISSION (/dokumenteNachreichen)
 *
 * Customers (when TK asks for something) and admins (on the customer's
 * behalf) can send a new passport photo or other documents for an
 * application TK already has. Files go straight to TK; we only keep a short
 * record (file names, sizes, who, when) in payload.tkUploads.
 */

export type TkUploadKind = "PASSBILD" | "DOKUMENT";

export type TkUploadRecord = {
  at: string;
  by: "customer" | "admin";
  byEmail?: string;
  files: { kind: TkUploadKind; name: string; size: number }[];
  comment?: string;
  ok: boolean;
  error?: string;
};

export type TkUploadFile = { kind: TkUploadKind; name: string; data: Buffer };

// Vercel rejects request bodies above 4.5 MB, so the whole upload stays below that.
export const TK_UPLOAD_MAX_TOTAL_BYTES = 4 * 1024 * 1024;
export const TK_UPLOAD_MAX_FILES = 10; // TK limit
export const TK_COMMENT_MAX = 250; // TK limit
const PHOTO_MIN_WIDTH = 300;
const PHOTO_MIN_HEIGHT = 400;
const CUSTOMER_UPLOADS_PER_DAY = 5;
// The same files again within this time are a repeated click, not a new upload.
const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;
const RECORD_LIMIT = 30;

type Payload = {
  personal?: { email?: string };
  tkApi?: { antragId?: string | null; environment?: string };
  tkStatus?: TkStatus;
  tkUploads?: TkUploadRecord[];
};

export class TkUploadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "TkUploadError";
  }
}

/** Whether documents can still be sent to TK for this application. */
export function tkUploadAllowed(app: { provider: string; status: string; payload: unknown }) {
  const payload = (app.payload ?? {}) as Payload;
  return (
    app.provider === "TK" &&
    app.status === "SUBMITTED" &&
    !!payload.tkApi?.antragId &&
    (payload.tkApi.environment ?? "staging") === getTkEnvironment() &&
    !isTkStatusFinal(payload.tkStatus)
  );
}

/** The customer sees the upload only while TK has an open action for them. */
export function tkCustomerUploadAllowed(app: { provider: string; status: string; payload: unknown }) {
  const payload = (app.payload ?? {}) as Payload;
  return tkUploadAllowed(app) && (payload.tkStatus?.aktionen?.length ?? 0) > 0;
}

/** Whether TK currently asks for a passport photo. */
export function tkNeedsPhoto(payload: unknown) {
  return !!(payload as Payload | null)?.tkStatus?.aktionen?.some((item) => item.aktion === "UploadPassbild");
}

export function tkUploadRecords(payload: unknown): TkUploadRecord[] {
  const list = (payload as Payload | null)?.tkUploads;
  return Array.isArray(list) ? list : [];
}

/* -------------------------------------------------------------------------- */
/*                                 FILE CHECKS                                */
/* -------------------------------------------------------------------------- */

type FileType = { contentType: string; label: string };

const startsWith = (data: Buffer, bytes: number[]) => bytes.every((byte, i) => data[i] === byte);

/** Detects the real file type from its first bytes (never trusts the browser). */
function detectType(name: string, data: Buffer): FileType | null {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return { contentType: "application/pdf", label: "pdf" };
  if (startsWith(data, [0xff, 0xd8, 0xff])) return { contentType: "image/jpeg", label: "jpeg" };
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return { contentType: "image/png", label: "png" };
  if (startsWith(data, [0x49, 0x49, 0x2a, 0x00]) || startsWith(data, [0x4d, 0x4d, 0x00, 0x2a])) {
    return { contentType: "image/tiff", label: "tiff" };
  }
  if (startsWith(data, [0x42, 0x4d])) return { contentType: "image/bmp", label: "bmp" };
  if (startsWith(data, [0xd0, 0xcf, 0x11, 0xe0]) && ext === "doc") {
    return { contentType: "application/msword", label: "doc" };
  }
  if (startsWith(data, [0x50, 0x4b, 0x03, 0x04]) && ext === "docx") {
    return {
      contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      label: "docx",
    };
  }
  if (ext === "txt" && !data.subarray(0, 4096).includes(0)) return { contentType: "text/plain", label: "txt" };
  return null;
}

/** Width and height of a PNG or JPEG, or null when unknown. */
export function imageSize(data: Buffer): { width: number; height: number } | null {
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47]) && data.length >= 24) {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
  }
  if (startsWith(data, [0xff, 0xd8])) {
    let offset = 2;
    while (offset + 9 < data.length) {
      if (data[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = data[offset + 1];
      // SOF0..SOF15 except DHT (C4), JPG (C8) and DAC (CC) carry the size.
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: data.readUInt16BE(offset + 5), width: data.readUInt16BE(offset + 7) };
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      offset += 2 + data.readUInt16BE(offset + 2);
    }
  }
  return null;
}

/** Keeps TK's comment field to plain text TK accepts. */
export function cleanTkComment(value: unknown) {
  return String(value ?? "")
    .replace(/[^\p{L}\p{N} .,;:!?()\-/'"&+@#%]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, TK_COMMENT_MAX);
}

function toAttachments(files: TkUploadFile[]): TkAttachment[] {
  if (!files.length) throw new TkUploadError("Please choose at least one file.", 400);
  if (files.length > TK_UPLOAD_MAX_FILES) throw new TkUploadError(`Please send at most ${TK_UPLOAD_MAX_FILES} files at once.`, 400);
  const total = files.reduce((sum, file) => sum + file.data.length, 0);
  if (total > TK_UPLOAD_MAX_TOTAL_BYTES) throw new TkUploadError("The files are too large. Please keep them under 4 MB in total.", 400);
  if (files.filter((file) => file.kind === "PASSBILD").length > 1) {
    throw new TkUploadError("Please send only one passport photo.", 400);
  }

  return files.map((file) => {
    if (!file.data.length) throw new TkUploadError(`"${file.name}" is empty.`, 400);
    const type = detectType(file.name, file.data);

    if (file.kind === "PASSBILD") {
      if (!type || !["jpeg", "png", "tiff"].includes(type.label)) {
        throw new TkUploadError("The passport photo must be a JPG, PNG or TIFF image.", 400);
      }
      const size = imageSize(file.data);
      if (size && (size.width < PHOTO_MIN_WIDTH || size.height < PHOTO_MIN_HEIGHT)) {
        throw new TkUploadError(
          `The passport photo is too small (${size.width}×${size.height} px). TK needs at least ${PHOTO_MIN_WIDTH}×${PHOTO_MIN_HEIGHT} px.`,
          400,
        );
      }
    } else if (!type) {
      throw new TkUploadError(`"${file.name}" is not a supported file. Please use PDF, Word, JPG, PNG, BMP, TIFF or TXT.`, 400);
    }

    return {
      kind: file.kind,
      filename: file.name.replace(/[^\w.\- ]/g, "_").slice(0, 120) || "document",
      contentType: type!.contentType,
      data: file.data,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                                    UPLOAD                                  */
/* -------------------------------------------------------------------------- */

const tkMessageText = (messages: TkMessage[]) =>
  messages.map((item) => item.message).filter(Boolean).join(" ") || "TK did not accept the files.";

/**
 * Sends files to TK for one application. `customerEmail` is set for customer
 * uploads and must own the application; admins pass `adminEmail` instead.
 */
export async function uploadTkDocuments(input: {
  applicationId: string;
  files: TkUploadFile[];
  comment?: unknown;
  customerEmail?: string;
  adminEmail?: string;
}) {

  const app = await prisma.insuranceApplication.findUnique({
    where: { id: input.applicationId },
    select: { id: true, provider: true, status: true, payload: true },
  });
  if (!app || app.provider !== "TK") throw new TkUploadError("Application not found.", 404);

  const payload = (app.payload ?? {}) as Payload;
  const asCustomer = !!input.customerEmail;
  if (asCustomer) {
    const owner = payload.personal?.email?.trim().toLowerCase();
    if (!owner || owner !== input.customerEmail!.trim().toLowerCase()) {
      throw new TkUploadError("Application not found.", 404);
    }
    if (!tkCustomerUploadAllowed(app)) throw new TkUploadError("TK is not asking for documents right now.", 409);
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const recent = tkUploadRecords(payload).filter((item) => item.by === "customer" && Date.parse(item.at) > dayAgo);
    if (recent.length >= CUSTOMER_UPLOADS_PER_DAY) {
      throw new TkUploadError("You have sent several uploads today. Please try again tomorrow or contact us.", 429);
    }
  } else if (!tkUploadAllowed(app)) {
    throw new TkUploadError("Documents can no longer be sent to TK for this application.", 409);
  }

  const attachments = toAttachments(input.files);
  const comment = cleanTkComment(input.comment);

  const fingerprint = (files: { kind: string; name: string; size: number }[]) =>
    files.map((file) => `${file.kind}:${file.name}:${file.size}`).sort().join("|");
  const current = fingerprint(attachments.map((file) => ({ kind: file.kind, name: file.filename, size: file.data.length })));
  const duplicate = tkUploadRecords(payload).find(
    (item) => item.ok && Date.now() - Date.parse(item.at) < DUPLICATE_WINDOW_MS && fingerprint(item.files) === current,
  );
  if (duplicate) return duplicate;
  const record: TkUploadRecord = {
    at: new Date().toISOString(),
    by: asCustomer ? "customer" : "admin",
    ...(input.adminEmail ? { byEmail: input.adminEmail } : {}),
    files: attachments.map((file) => ({ kind: file.kind, name: file.filename, size: file.data.length })),
    ...(comment ? { comment } : {}),
    ok: false,
  };

  let result: { ok: true } | { ok: false; message: string; status: number };
  try {
    const answer = await submitTkDocuments(payload.tkApi!.antragId!, comment, attachments);
    result = answer.ok ? { ok: true } : { ok: false, message: tkMessageText(answer.messages), status: 400 };
  } catch (error) {
    console.error("TK DOCUMENT UPLOAD ERROR:", error instanceof TkApiError ? error.message : error);
    result = { ok: false, message: "TK could not be reached. Please try again later.", status: 502 };
  }

  record.ok = result.ok;
  if (!result.ok) record.error = result.message;
  await saveUploadRecord(app.id, record);

  if (!result.ok) throw new TkUploadError(result.message, result.status);
  return record;
}

async function saveUploadRecord(id: string, record: TkUploadRecord) {
  // Re-read so a status check that ran meanwhile is not overwritten.
  const fresh = await prisma.insuranceApplication.findUnique({ where: { id }, select: { payload: true } });
  const payload = (fresh?.payload ?? {}) as Payload & Record<string, unknown>;
  const tkUploads = [...tkUploadRecords(payload), record].slice(-RECORD_LIMIT);
  await prisma.insuranceApplication.update({
    where: { id },
    data: { payload: { ...payload, tkUploads } as unknown as Prisma.InputJsonValue },
  });
}

/** Reads the upload form: `kind` (PASSBILD | DOKUMENT), `files`, `comment`. */
export async function readTkUploadForm(req: Request): Promise<{ files: TkUploadFile[]; comment: string }> {
  const length = Number(req.headers.get("content-length") || 0);
  if (length > TK_UPLOAD_MAX_TOTAL_BYTES + 256 * 1024) {
    throw new TkUploadError("The files are too large. Please keep them under 4 MB in total.", 413);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new TkUploadError("The upload could not be read. Please try again.", 400);
  }

  const kind: TkUploadKind = form.get("kind") === "PASSBILD" ? "PASSBILD" : "DOKUMENT";
  const entries = form.getAll("files").filter((item): item is File => typeof item === "object" && "arrayBuffer" in item);
  const files = await Promise.all(
    entries.map(async (file) => ({ kind, name: file.name || "document", data: Buffer.from(await file.arrayBuffer()) })),
  );
  return { files, comment: String(form.get("comment") ?? "") };
}
