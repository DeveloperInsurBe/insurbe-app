"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Info, Loader2, Lock } from "lucide-react";

import {
  BLOCKED_ACCOUNT_CONSENT_TEXT,
  BLOCKED_ACCOUNT_COSTS,
  BLOCKED_ACCOUNT_DEFAULT_DURATION,
  BLOCKED_ACCOUNT_DURATIONS,
  BLOCKED_ACCOUNT_MONTHLY_REQUIRED,
  blockedAccountTotal,
} from "@/lib/blockedAccount/config";

const euro = (amount: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

const inputClass =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#820ad1] focus:ring-4 focus:ring-[#820ad1]/10";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500";

const EMPTY_BLOCKED_ACCOUNT_LEAD = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  countryOfResidence: "",
  plannedStart: "",
  message: "",
  website: "", // honeypot, stays empty for real visitors
};
type BlockedAccountLeadField = keyof typeof EMPTY_BLOCKED_ACCOUNT_LEAD;

/** Calculator and "We help you open it" form, side by side; the form sends the planned amount along. */
export default function BlockedAccountPlanner({ countries }: { countries: { code: string; name: string }[] }) {
  const [monthlyText, setMonthlyText] = useState(String(BLOCKED_ACCOUNT_MONTHLY_REQUIRED));
  const [months, setMonths] = useState<number>(BLOCKED_ACCOUNT_DEFAULT_DURATION);
  const monthly = Math.max(0, Math.round(Number(monthlyText) || 0));
  const { blocked, total } = blockedAccountTotal(monthly, months);
  const belowRequired = monthly > 0 && monthly < BLOCKED_ACCOUNT_MONTHLY_REQUIRED;

  const [lead, setLead] = useState(EMPTY_BLOCKED_ACCOUNT_LEAD);
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const set = (key: BlockedAccountLeadField, value: string) => setLead((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/blocked-account/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lead, monthlyAmount: monthly, durationMonths: months, consent }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Your request could not be sent.");
      setSent(true);
    } catch (leadError) {
      setError((leadError as Error).message);
    } finally {
      setSending(false);
    }
  };

  const field = (key: BlockedAccountLeadField, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input value={lead[key]} onChange={(e) => set(key, e.target.value)} className={inputClass} {...props} />
    </label>
  );

  return (
    <section id="blocked-account-planner" className="scroll-mt-20 bg-gradient-to-b from-[#f7f2fd] to-white px-4 py-16 sm:px-8 sm:py-20 lg:px-18">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">Plan your blocked account</h2>
          <p className="mt-3 text-gray-600">Work out your amount, then leave your details – we&apos;ll help you open the account.</p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {/* Calculator */}
          <div className="overflow-hidden rounded-3xl border border-[#efe3fb] bg-white shadow-[0_20px_60px_-25px_rgba(130,10,209,0.3)]">
            <div className="bg-gradient-to-br from-[#5b0894] via-[#820ad1] to-[#a855f7] px-6 py-5 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Blocked account calculator</p>
              <p className="mt-1 text-sm text-white/85">Required for the visa: {euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)} per month</p>
            </div>

            <div className="p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Monthly amount</span>
                  <div className="flex h-11 items-center gap-2 rounded-xl border border-gray-200 px-3 focus-within:border-[#820ad1] focus-within:ring-4 focus-within:ring-[#820ad1]/10">
                    <span className="text-sm text-gray-400">€</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={monthlyText}
                      onChange={(e) => setMonthlyText(e.target.value.replace(/^0+(?=\d)/, ""))}
                      className="w-full bg-transparent text-base font-semibold text-gray-900 outline-none"
                    />
                  </div>
                </label>
                <div>
                  <span className={labelClass}>Duration</span>
                  <div className="grid h-11 grid-cols-3 gap-1 rounded-xl bg-[#f5edfd] p-1" role="radiogroup" aria-label="Duration">
                    {BLOCKED_ACCOUNT_DURATIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={months === option}
                        onClick={() => setMonths(option)}
                        className={`rounded-lg text-sm font-semibold transition ${
                          months === option ? "bg-[#820ad1] text-white shadow" : "text-[#5b0894] hover:bg-white/70"
                        }`}
                      >
                        {option} mo
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {belowRequired ? (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <Info size={14} className="mt-0.5 shrink-0" /> The visa usually needs at least {euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)} per month.
                </p>
              ) : null}

              <dl className="mt-5 divide-y divide-gray-100 text-sm">
                <div className="flex justify-between gap-3 py-2.5">
                  <dt className="text-gray-600">
                    Blocked amount ({euro(monthly)} × {months})
                  </dt>
                  <dd className="font-semibold text-gray-900">{euro(blocked)}</dd>
                </div>
                {BLOCKED_ACCOUNT_COSTS.map((cost) => (
                  <div key={cost.key} className="flex justify-between gap-3 py-2.5">
                    <dt className="text-gray-600">{cost.label}</dt>
                    <dd className="font-semibold text-gray-900">{euro(cost.amount)}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 flex items-end justify-between gap-3 rounded-2xl bg-[#f5edfd] px-5 py-4">
                <span className="text-sm font-semibold text-[#5b0894]">Total to deposit</span>
                <span className="text-3xl font-black text-[#820ad1]">{euro(total)}</span>
              </div>
              <p className="mt-3 text-xs text-gray-500">
                Estimate. Fees depend on the bank – we confirm the exact amount before you open the account.
              </p>
            </div>
          </div>

          {/* Lead form */}
          <div className="rounded-3xl border border-[#efe3fb] bg-white p-6 shadow-[0_20px_60px_-25px_rgba(130,10,209,0.3)]">
            {sent ? (
              <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                <CheckCircle2 className="h-14 w-14 text-emerald-600" />
                <h3 className="mt-4 text-2xl font-black text-gray-900">Thank you, {lead.firstName}!</h3>
                <p className="mt-2 max-w-sm text-sm text-gray-600">
                  We received your request and sent a confirmation to <b>{lead.email}</b>. Our team will contact you soon to help you
                  open your blocked account.
                </p>
              </div>
            ) : (
              <form onSubmit={submit}>
                <h3 className="text-xl font-black text-gray-900">We help you open it</h3>
                <p className="mt-1 text-sm text-gray-500">Leave your details – your planned amount ({euro(total)}) is sent along.</p>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {field("firstName", "First name", { required: true, autoComplete: "given-name", maxLength: 60 })}
                  {field("lastName", "Last name", { required: true, autoComplete: "family-name", maxLength: 60 })}
                  {field("email", "Email", { required: true, type: "email", autoComplete: "email", maxLength: 120 })}
                  {field("phone", "Phone / WhatsApp (optional)", { type: "tel", autoComplete: "tel", maxLength: 30, placeholder: "+91 …" })}
                  <label className="block">
                    <span className={labelClass}>You live in</span>
                    <select value={lead.countryOfResidence} onChange={(e) => set("countryOfResidence", e.target.value)} className={inputClass}>
                      <option value="">Choose (optional)</option>
                      {countries.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {field("plannedStart", "Studies start (optional)", { type: "month" })}
                </div>
                <label className="mt-4 block">
                  <span className={labelClass}>Anything we should know? (optional)</span>
                  <textarea
                    value={lead.message}
                    onChange={(e) => set("message", e.target.value)}
                    maxLength={1000}
                    rows={3}
                    className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-[#820ad1] focus:ring-4 focus:ring-[#820ad1]/10"
                  />
                </label>
                {/* Honeypot – hidden from people, bots fill it in */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={lead.website}
                  onChange={(e) => set("website", e.target.value)}
                  className="hidden"
                  aria-hidden
                />

                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    required
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#820ad1]"
                  />
                  <span>
                    {BLOCKED_ACCOUNT_CONSENT_TEXT}{" "}
                    <a href="/privacypolicy" target="_blank" rel="noopener" className="font-semibold text-[#820ad1] hover:underline">
                      Privacy policy
                    </a>
                  </span>
                </label>

                {error ? (
                  <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                    <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={sending}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#820ad1] to-[#a855f7] text-sm font-semibold text-white shadow-lg shadow-[#820ad1]/25 transition hover:brightness-110 disabled:opacity-60"
                >
                  {sending ? <Loader2 size={16} className="animate-spin" /> : null}
                  {sending ? "Sending…" : "Get help opening my account"}
                  {!sending ? <ArrowRight size={16} /> : null}
                </button>
                <p className="mt-2 inline-flex w-full items-center justify-center gap-1.5 text-center text-xs text-gray-500">
                  <Lock size={12} /> Free and without obligation.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
