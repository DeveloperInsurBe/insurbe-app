/**
 * Low-level calls to HanseMerkur's OBS REST API: bookings live on
 * HMR_REST_BASE_URL (api[-test].hmrv.de/rest), payments on
 * HMR_PAYMENT_BASE_URL (payment[-test].hmrv.de/rest). Every call sends Basic
 * auth plus the X-API-Key and has a timeout.
 */

export class HmrApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public requestId?: string,
    /** Input field HanseMerkur rejected, e.g. "customer.email" (when it says). */
    public field?: string,
  ) {
    super(message);
  }
}

type HmrError = {
  messages?: { messageCode?: string; message?: string }[];
  fields?: { field?: string; message?: string }[];
  detail?: string;
  requestId?: string;
};

export const hmrMetadata = (insuranceCompany?: string) => ({
  requestorId: process.env.HMR_REQUESTOR_ID ?? "",
  partnerId: process.env.HMR_TERMINAL_ID ?? "",
  ...(insuranceCompany ? { insuranceCompany } : {}),
});

export async function hmrRequest<T>(
  service: "booking" | "payment",
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
): Promise<T> {
  const { HMR_USERNAME, HMR_PASSWORD, HMR_API_KEY, HMR_REQUESTOR_ID, HMR_TERMINAL_ID } = process.env;
  if (!HMR_USERNAME || !HMR_PASSWORD || !HMR_API_KEY || !HMR_REQUESTOR_ID || !HMR_TERMINAL_ID) {
    throw new HmrApiError("HanseMerkur settings are missing", 503);
  }
  const base =
    service === "payment"
      ? process.env.HMR_PAYMENT_BASE_URL || "https://payment-test.hmrv.de/rest"
      : process.env.HMR_REST_BASE_URL || "https://api-test.hmrv.de/rest";

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${HMR_USERNAME}:${HMR_PASSWORD}`).toString("base64")}`,
        "X-API-Key": HMR_API_KEY,
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(Number(process.env.HMR_API_TIMEOUT_MS) || 20000),
    });
  } catch (error) {
    throw new HmrApiError(`HanseMerkur not reachable: ${(error as Error).message}`, 503);
  }

  const data = (await response.json().catch(() => null)) as (T & HmrError) | null;
  if (!response.ok || !data) {
    const first = data?.messages?.[0];
    const field = data?.fields?.[0];
    throw new HmrApiError(
      first?.message || (field ? `${field.field}: ${field.message}` : data?.detail) || `HanseMerkur error ${response.status}`,
      response.status,
      first?.messageCode,
      data?.requestId,
      field?.field,
    );
  }
  return data;
}

// Readable names for the fields HanseMerkur may reject.
const FIELD_LABELS: [RegExp, string][] = [
  [/mail/i, "Email"],
  [/phone/i, "Phone"],
  [/given|first/i, "First name"],
  [/surname|last|family/i, "Last name"],
  [/street.*(number|no)|house/i, "House number"],
  [/street/i, "Street"],
  [/postal|zip/i, "Postal code"],
  [/city/i, "City"],
  [/country/i, "Country"],
  [/birth/i, "Date of birth"],
];

/**
 * Turns a HanseMerkur error into something a customer can act on.
 * `customerFixable` is true when changing their details may help (HTTP 400);
 * otherwise the problem is on HanseMerkur's or our side and they should retry.
 */
export function hmrCustomerError(error: HmrApiError): { message: string; customerFixable: boolean } {
  if (error.code === "7900") {
    return {
      message: "HanseMerkur does not accept this email address. Please use a different email address (for example your personal one).",
      customerFixable: true,
    };
  }
  if (error.code === "4019") {
    return {
      message: "HanseMerkur already has a booking for this person and period. Please check your inbox or contact support@insurbe.com.",
      customerFixable: true,
    };
  }
  if (![400, 409, 422].includes(error.status)) {
    return { message: "HanseMerkur could not take the booking right now. Please try again in a moment.", customerFixable: false };
  }
  const reason = error.message.replace(/\s+/g, " ").trim().slice(0, 200);
  const label = error.field ? FIELD_LABELS.find(([pattern]) => pattern.test(error.field!))?.[1] : undefined;
  if (label) {
    return { message: `Please check "${label}". HanseMerkur says: ${reason.replace(/^[\w.\[\]]+:\s*/, "")}`, customerFixable: true };
  }
  if (reason && !/^HanseMerkur error \d+$/.test(reason)) {
    return { message: `HanseMerkur could not accept these details: ${reason}`, customerFixable: true };
  }
  return { message: "HanseMerkur could not accept these details. Please check them and try again.", customerFixable: true };
}
