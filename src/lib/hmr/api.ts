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
    );
  }
  return data;
}
