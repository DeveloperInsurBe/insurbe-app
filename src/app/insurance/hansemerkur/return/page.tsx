import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, FileText, XCircle } from "lucide-react";

import { HmrApiError } from "@/lib/hmr/api";
import { findHmrBooking, hmrBookingEnabled, refreshHmrBooking, type HmrPayload } from "@/lib/hmr/bookings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your HanseMerkur insurance | InsurBe", robots: { index: false, follow: false } };

const day = (value: string) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Europe/Berlin" }) : "";
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency || "EUR" }).format(amount);

/** Where HanseMerkur's payment page sends the customer back. */
export default async function HmrReturnPage({ searchParams }: { searchParams: Promise<{ ref?: string; token?: string }> }) {
  if (!hmrBookingEnabled()) notFound();
  const params = await searchParams;
  // HanseMerkur may glue "?status=..." to a parameter (see findHmrBooking).
  const ref = (params.ref ?? "").split("?")[0];
  const token = (params.token ?? "").split("?")[0];
  const record = await findHmrBooking(ref, token);
  if (!record) notFound();

  let payload: HmrPayload = record.payload;
  let checkFailed = false;
  try {
    payload = await refreshHmrBooking(record);
  } catch (error) {
    checkFailed = true;
    console.error("HMR RETURN CHECK ERROR:", error instanceof HmrApiError ? `${error.status} ${error.message}` : error);
  }

  const { product } = payload;
  const confirmed = payload.policyStatus === "CONFIRMED";
  const ended = ["CANCELLED", "RESERVED_CANCELLED", "TERMINATED", "EXPIRED"].includes(payload.policyStatus);
  const selfUrl = `/insurance/hansemerkur/return?ref=${encodeURIComponent(ref)}&token=${encodeURIComponent(token)}`;

  return (
    <main className="bg-[#f7f5fb] px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-xl rounded-3xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8">
        {confirmed ? (
          <>
            <CheckCircle2 className="h-12 w-12 text-emerald-600" />
            <h1 className="mt-3 text-2xl font-black text-gray-900">You&apos;re insured!</h1>
            <p className="mt-1 text-sm text-gray-600">
              HanseMerkur confirmed your insurance. We&apos;ve sent the details to <b>{payload.customer.email}</b>.
            </p>
          </>
        ) : ended ? (
          <>
            <XCircle className="h-12 w-12 text-red-500" />
            <h1 className="mt-3 text-2xl font-black text-gray-900">This booking is no longer open</h1>
            <p className="mt-1 text-sm text-gray-600">The reservation was cancelled or has expired. Please get a new price to book again.</p>
          </>
        ) : (
          <>
            <Clock className="h-12 w-12 text-amber-500" />
            <h1 className="mt-3 text-2xl font-black text-gray-900">Payment not completed yet</h1>
            <p className="mt-1 text-sm text-gray-600">
              {checkFailed
                ? "We couldn't check your payment with HanseMerkur just now. Please check again in a moment."
                : "Your insurance is reserved, but HanseMerkur hasn't received the payment yet. If you just paid, please check again in a minute."}
            </p>
          </>
        )}

        <dl className="mt-5 space-y-2 rounded-2xl bg-gray-50 p-4 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-gray-500">Policy number</dt>
            <dd className="font-mono font-semibold text-gray-900">{payload.policyNumber}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-gray-500">Product</dt>
            <dd className="text-right font-medium text-gray-900">{product.title}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-gray-500">Cover</dt>
            <dd className="text-gray-900">
              {day(product.contractBegin)} – {day(product.contractEnd)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-gray-500">Premium</dt>
            <dd className="font-semibold text-gray-900">{money(product.premium, product.currency)}</dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-col gap-2">
          {confirmed && payload.policyUrl ? (
            <a
              href={payload.policyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#820ad1] text-sm font-semibold text-white hover:bg-[#6d08b0]"
            >
              <FileText size={16} /> Download your insurance certificate
            </a>
          ) : null}
          {!confirmed && !ended && payload.approvalUrl ? (
            <>
              <a
                href={payload.approvalUrl}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-[#820ad1] text-sm font-semibold text-white hover:bg-[#6d08b0]"
              >
                Complete the payment
              </a>
              <Link href={selfUrl} className="inline-flex h-11 items-center justify-center rounded-xl border border-gray-200 text-sm font-semibold text-gray-700">
                I&apos;ve paid – check again
              </Link>
            </>
          ) : null}
          {ended ? (
            <Link href="/products/incomingvisaseakers#get-your-price" className="inline-flex h-12 items-center justify-center rounded-xl bg-[#820ad1] text-sm font-semibold text-white">
              Get a new price
            </Link>
          ) : null}
        </div>
        <p className="mt-5 text-center text-xs text-gray-500">
          Questions? <a href="mailto:support@insurbe.com" className="font-semibold text-[#820ad1]">support@insurbe.com</a>
        </p>
      </div>
    </main>
  );
}
