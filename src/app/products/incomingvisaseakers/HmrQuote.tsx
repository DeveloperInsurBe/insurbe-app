"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { HMR_CHOOSE_EVENT } from "./IncomingProducts";
import { takeHmrJourneyPrefill } from "./journeyPrefill";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Check,
  FileText,
  Loader2,
  Lock,
  Pencil,
  ShieldCheck,
  X,
  Zap,
} from "lucide-react";

type Product = {
  insuranceCompany: string;
  productId: number;
  title: string;
  premium: number;
  currency: string;
  contractBegin: string;
  contractEnd: string;
  coverage: string[];
  documents: { type: string; label: string; url: string }[];
  addOn: boolean;
  slug: "young-travel" | "foreign-guests" | "visa-travel" | null;
};

const iso = (date: Date) => date.toISOString().slice(0, 10);
const plusDays = (days: number, from = new Date()) => {
  const date = new Date(from);
  date.setDate(date.getDate() + days);
  return date;
};
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: currency || "EUR" }).format(amount);
const days = (from: string, to: string) =>
  Math.max(1, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000));
const shortDate = (value: string) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Europe/Berlin" }) : "";

const PRODUCT_NAMES: Record<NonNullable<Product["slug"]>, string> = {
  "young-travel": "Young Travel Incoming",
  "foreign-guests": "Foreign Guests",
  "visa-travel": "Visa Travel",
};

/** Reason for the stay that fits each product, set when "Apply now" picks one. */
const REASON_FOR: Record<NonNullable<Product["slug"]>, string> = {
  "young-travel": "STUDENT_PRIVATE",
  "foreign-guests": "VACATION",
  "visa-travel": "VACATION",
};

/** HanseMerkur's titles are abbreviated ("Health Ins. foreign y. guests 365 d. Basic (YT In)"); show a readable name. */
function nameOf(product: Product) {
  const tier = product.title.match(/\b(Basic|Profi|Comfort|Premium|Plus)\b/i)?.[1];
  const short = product.title.match(/\b(\d{2,3})\s*(?:d\.|days)/i)?.[1];
  const name = product.slug ? PRODUCT_NAMES[product.slug] : product.title;
  return { name, tier: tier ? tier[0].toUpperCase() + tier.slice(1).toLowerCase() : null, limit: short && short !== "365" ? `${short} days` : null };
}

const inputClass =
  "h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#820ad1] focus:ring-4 focus:ring-[#820ad1]/10";
const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-gray-500";

/** "Get your price": live HanseMerkur prices for a stay in Germany, optionally booked right here. */
export default function HmrQuote({
  countries,
  reasons,
  bookingEnabled = false,
}: {
  countries: { code: string; name: string }[];
  reasons: { value: string; label: string }[];
  bookingEnabled?: boolean;
}) {
  const defaults = useMemo(() => {
    const arrival = plusDays(14);
    return { arrival: iso(arrival), start: iso(arrival), end: iso(plusDays(364, arrival)) };
  }, []);
  const [form, setForm] = useState({
    birthDate: "",
    arrivalDate: defaults.arrival,
    startDate: defaults.start,
    endDate: defaults.end,
    countryOfResidence: "",
    reason: "STUDENT_PRIVATE",
  });
  const [products, setProducts] = useState<Product[] | null>(null);
  // The details the shown prices were calculated for (the form may change afterwards).
  const [quotedFor, setQuotedFor] = useState<typeof form | null>(null);
  const [selected, setSelected] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);
  const birthDateRef = useRef<HTMLInputElement>(null);
  // Product picked with "Apply now" further down the page.
  const [preferred, setPreferred] = useState<NonNullable<Product["slug"]> | null>(null);
  // Came from the insurance journey (Compare Plans): its answers filled the form.
  const [fromJourney, setFromJourney] = useState<{ birthYear: number | null } | null>(null);

  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    const onChoose = (event: Event) => {
      const slug = (event as CustomEvent<string>).detail;
      if (!(slug in PRODUCT_NAMES)) return;
      setPreferred(slug as NonNullable<Product["slug"]>);
      setForm((current) => ({ ...current, reason: REASON_FOR[slug as NonNullable<Product["slug"]>] }));
      window.setTimeout(() => birthDateRef.current?.focus({ preventScroll: true }), 500);
    };
    window.addEventListener(HMR_CHOOSE_EVENT, onChoose);
    return () => window.removeEventListener(HMR_CHOOSE_EVENT, onChoose);
  }, []);

  // Hand-over from the insurance journey. The journey only knows the birth
  // year, so the full date of birth stays empty for the customer to enter.
  useEffect(() => {
    const prefill = takeHmrJourneyPrefill();
    if (!prefill) return;
    const country = countries.some((item) => item.code === prefill.countryOfResidence) ? prefill.countryOfResidence : null;
    const reason = reasons.some((item) => item.value === prefill.reason) ? prefill.reason : null;
    setForm((current) => ({
      ...current,
      countryOfResidence: country ?? current.countryOfResidence,
      reason: reason ?? REASON_FOR[prefill.slug],
      arrivalDate: prefill.startDate,
      startDate: prefill.startDate,
      endDate: prefill.endDate,
    }));
    setPreferred(prefill.slug);
    setFromJourney({ birthYear: prefill.birthYear });
    const timer = window.setTimeout(() => {
      document.getElementById("get-your-price")?.scrollIntoView({ behavior: "smooth", block: "start" });
      birthDateRef.current?.focus({ preventScroll: true });
    }, 400);
    return () => window.clearTimeout(timer);
    // Runs once on arrival; countries and reasons come from the server and do not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setProducts(null);
    setSelected(null);
    setLoading(true);
    try {
      const response = await fetch("/api/hmr/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || "Prices are not available right now.");
      setProducts(data.products ?? []);
      setQuotedFor(form);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (quoteError) {
      setError((quoteError as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const today = iso(new Date());
  const wanted = quotedFor ? days(quotedFor.startDate, quotedFor.endDate) : 0;
  const coversAll = (product: Product) => !product.contractEnd || days(product.contractBegin, product.contractEnd) + 2 >= wanted;
  // The product picked with "Apply now" first, then offers covering the whole stay (cheapest first), shorter ones last.
  const isPreferred = (product: Product) => preferred !== null && product.slug === preferred;
  const main = (products ?? [])
    .filter((product) => !product.addOn)
    .sort(
      (a, b) =>
        Number(coversAll(b)) - Number(coversAll(a)) || Number(isPreferred(b)) - Number(isPreferred(a)) || a.premium - b.premium,
    );
  const preferredMissing = preferred !== null && products !== null && !main.some(isPreferred);
  const addOns = (products ?? []).filter((product) => product.addOn);
  const cheapestFull = main.filter(coversAll).sort((a, b) => a.premium - b.premium)[0];
  const countryName = countries.find((country) => country.code === quotedFor?.countryOfResidence)?.name;
  const reasonLabel = reasons.find((reason) => reason.value === quotedFor?.reason)?.label;

  return (
    <section id="get-your-price" className="relative overflow-hidden bg-gradient-to-b from-[#f7f2fd] to-white px-4 py-14 sm:py-20">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-[#820ad1]/10 blur-3xl" aria-hidden />

      <div className="relative mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e9d7ff] bg-white px-3 py-1 text-xs font-semibold text-[#820ad1] shadow-sm">
            <Zap size={13} /> Live prices from HanseMerkur
          </span>
          <h2 className="mt-4 text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">Get your price in seconds</h2>
          <p className="mt-3 text-base text-gray-600">Five quick questions – no name or email needed to see your price.</p>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-gray-700">
            {["Final prices, no hidden fees", bookingEnabled ? "Book & pay in minutes" : "Booked directly with HanseMerkur", "Documents by email"].map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check size={15} className="text-emerald-600" /> {item}
              </li>
            ))}
          </ul>
        </div>

        <form
          onSubmit={submit}
          className="mx-auto mt-8 max-w-5xl rounded-3xl border border-white bg-white/90 p-5 shadow-[0_20px_60px_-20px_rgba(130,10,209,0.25)] ring-1 ring-[#efe3fb] backdrop-blur sm:p-7"
        >
          {fromJourney ? (
            <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-[#e9d7ff] bg-[#faf6fe] px-4 py-3 text-sm text-gray-700 sm:flex-row sm:items-center sm:justify-between">
              <p>
                We filled in your answers from the questionnaire. Add your full date of birth and check the dates of your stay.
              </p>
              <Link
                href="/calculator"
                className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#820ad1] hover:underline"
              >
                <ArrowLeft size={14} /> Back to compare plans
              </Link>
            </div>
          ) : null}
          {preferred ? (
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-[#f5edfd] py-1 pl-3 pr-1 text-sm text-[#5b0894]">
              You picked <b>{PRODUCT_NAMES[preferred]}</b>
              <button
                type="button"
                onClick={() => setPreferred(null)}
                aria-label="Show all products equally"
                className="rounded-full p-1 text-[#820ad1] hover:bg-white"
              >
                <X size={14} />
              </button>
            </p>
          ) : null}
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className={labelClass}>Date of birth</span>
              <input ref={birthDateRef} type="date" required max={today} value={form.birthDate} onChange={(e) => set("birthDate", e.target.value)} className={inputClass} />
              {fromJourney?.birthYear && !form.birthDate ? (
                <span className="mt-1 block text-xs text-[#820ad1]">You were born in {fromJourney.birthYear} – please add the day and month.</span>
              ) : null}
            </label>
            <label className="block">
              <span className={labelClass}>You live in</span>
              <select required value={form.countryOfResidence} onChange={(e) => set("countryOfResidence", e.target.value)} className={inputClass}>
                <option value="">Choose your country</option>
                {countries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>Reason for your stay</span>
              <select required value={form.reason} onChange={(e) => set("reason", e.target.value)} className={inputClass}>
                {reasons.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={labelClass}>Arrival in Germany</span>
              <input type="date" required value={form.arrivalDate} onChange={(e) => set("arrivalDate", e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className={labelClass}>Cover from</span>
              <input type="date" required min={today} value={form.startDate} onChange={(e) => set("startDate", e.target.value)} className={inputClass} />
            </label>
            <label className="block">
              <span className={labelClass}>Cover until</span>
              <input type="date" required min={form.startDate || today} value={form.endDate} onChange={(e) => set("endDate", e.target.value)} className={inputClass} />
            </label>
          </div>

          <div className="mt-6 flex flex-col items-center gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-between">
            <p className="inline-flex items-center gap-1.5 text-xs text-gray-500">
              <Lock size={13} /> Your answers are only used to calculate the price.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#820ad1] to-[#a855f7] px-8 text-sm font-semibold text-white shadow-lg shadow-[#820ad1]/25 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? "Getting your prices…" : "Show my prices"}
              {!loading ? <ArrowRight size={16} /> : null}
            </button>
          </div>
          {error ? (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
            </p>
          ) : null}
        </form>

        {products && quotedFor ? (
          <div ref={resultsRef} className="mx-auto mt-10 max-w-5xl scroll-mt-24" aria-live="polite">
            {main.length === 0 ? (
              <p className="rounded-3xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
                No offers for these details. Please check the dates and the reason for your stay.
              </p>
            ) : (
              <>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h3 className="text-xl font-black text-gray-900">
                      {main.length} {main.length === 1 ? "offer" : "offers"} for you
                    </h3>
                    <p className="mt-1 flex flex-wrap gap-x-2 text-sm text-gray-500">
                      <span>{wanted} days of cover</span>·<span>{shortDate(quotedFor.startDate)} – {shortDate(quotedFor.endDate)}</span>
                      {countryName ? <>·<span>from {countryName}</span></> : null}
                      {reasonLabel ? <>·<span>{reasonLabel}</span></> : null}
                    </p>
                  </div>
                  <a href="#get-your-price" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#820ad1] hover:underline">
                    <Pencil size={14} /> Change details
                  </a>
                </div>
                {preferredMissing ? (
                  <p className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      {PRODUCT_NAMES[preferred]} isn&apos;t available here for these details – below are the options that fit.{" "}
                      <Link href={`/products/incomingvisaseakers/apply/${preferred}`} className="font-semibold underline">
                        Book {PRODUCT_NAMES[preferred]} on HanseMerkur&apos;s page instead
                      </Link>
                    </span>
                  </p>
                ) : null}

                <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {main.map((product) => {
                    const { name, tier, limit } = nameOf(product);
                    const full = coversAll(product);
                    const best = product === cheapestFull;
                    const chosen = isPreferred(product);
                    const badge = chosen ? "Your choice" : best ? "Best price" : null;
                    return (
                      <article
                        key={`${product.insuranceCompany}-${product.productId}`}
                        className={`relative flex flex-col rounded-3xl border bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-xl ${
                          best || chosen ? "border-[#820ad1] shadow-[0_18px_50px_-20px_rgba(130,10,209,0.45)]" : "border-gray-200 shadow-sm"
                        }`}
                      >
                        {badge ? (
                          <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-[#820ad1] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                            <BadgeCheck size={12} /> {badge}
                            {chosen && best ? " · Best price" : ""}
                          </span>
                        ) : null}
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                              {product.insuranceCompany === "ADVIGON" ? "ADVIGON · HanseMerkur group" : "HanseMerkur"}
                            </p>
                            <h4 className="mt-1 text-lg font-bold leading-snug text-gray-900">{name}</h4>
                          </div>
                          {tier ? (
                            <span className="shrink-0 rounded-full bg-[#f5edfd] px-2.5 py-1 text-xs font-bold text-[#820ad1]">{tier}</span>
                          ) : null}
                        </div>

                        <div className="mt-5">
                          <p className="text-4xl font-black tracking-tight text-gray-900">{money(product.premium, product.currency)}</p>
                          <p className="mt-0.5 text-xs text-gray-500">one-time payment for the whole period</p>
                        </div>

                        <p className="mt-4 inline-flex items-center gap-1.5 text-sm text-gray-700">
                          <CalendarDays size={15} className="text-gray-400" />
                          {shortDate(product.contractBegin)} – {shortDate(product.contractEnd)}
                        </p>
                        {!full ? (
                          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                            <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                            Covers only {days(product.contractBegin, product.contractEnd)} of your {wanted} days{limit ? ` (max. ${limit})` : ""}
                          </p>
                        ) : null}

                        {product.coverage.length ? (
                          <ul className="mt-4 space-y-1.5 border-t border-gray-100 pt-4 text-sm text-gray-700">
                            {product.coverage.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-emerald-600" /> {item}
                              </li>
                            ))}
                          </ul>
                        ) : null}

                        {product.documents.length ? (
                          <details className="group mt-4 text-sm">
                            <summary className="cursor-pointer list-none font-semibold text-gray-600 hover:text-[#820ad1]">
                              <span className="inline-flex items-center gap-1.5">
                                <FileText size={14} /> Documents ({product.documents.length})
                              </span>
                            </summary>
                            <ul className="mt-2 space-y-1 pl-5">
                              {product.documents.map((document) => (
                                <li key={document.type}>
                                  <a href={document.url} target="_blank" rel="noopener noreferrer" className="text-[#820ad1] hover:underline">
                                    {document.label}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}

                        <div className="mt-auto pt-6">
                          {bookingEnabled ? (
                            <button
                              type="button"
                              onClick={() => setSelected(product)}
                              className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition ${
                                best
                                  ? "bg-gradient-to-r from-[#820ad1] to-[#a855f7] text-white shadow-lg shadow-[#820ad1]/25 hover:brightness-110"
                                  : "border border-[#e3cdfb] bg-white text-[#820ad1] hover:bg-[#faf5ff]"
                              }`}
                            >
                              Book now <ArrowRight size={16} />
                            </button>
                          ) : product.slug ? (
                            <Link
                              href={`/products/incomingvisaseakers/apply/${product.slug}`}
                              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#820ad1] text-sm font-semibold text-white hover:bg-[#6d08b0]"
                            >
                              Choose <ArrowRight size={16} />
                            </Link>
                          ) : (
                            <Link
                              href="/contact"
                              className="inline-flex h-12 w-full items-center justify-center rounded-xl border border-[#e9d7ff] text-sm font-semibold text-[#820ad1]"
                            >
                              Ask us about this product
                            </Link>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {addOns.length ? (
                  <div className="mt-6 rounded-3xl border border-gray-200 bg-white p-5">
                    <p className="font-semibold text-gray-900">Optional add-on packages</p>
                    <p className="text-xs text-gray-500">Extra cover HanseMerkur offers for this stay – ask us if you need one.</p>
                    <ul className="mt-3 divide-y divide-gray-100 text-sm">
                      {addOns.map((product) => (
                        <li key={product.productId} className="flex justify-between gap-3 py-2 text-gray-700">
                          <span>{product.title}</span>
                          <span className="shrink-0 font-semibold">{money(product.premium, product.currency)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : null}
      </div>

      {selected && quotedFor ? (
        <BookingDialog
          product={selected}
          quote={quotedFor}
          countries={countries}
          reasonLabel={reasonLabel ?? ""}
          onClose={() => setSelected(null)}
        />
      ) : null}
    </section>
  );
}

const EMPTY_CUSTOMER = {
  givenName: "",
  surname: "",
  email: "",
  telephone: "",
  streetName: "",
  streetNumber: "",
  postalCode: "",
  cityName: "",
  countryIsoCode: "DE",
};
type CustomerKey = keyof typeof EMPTY_CUSTOMER;

/** Name, contact and address, then on to HanseMerkur's secure payment page. */
function BookingDialog({
  product,
  quote,
  countries,
  reasonLabel,
  onClose,
}: {
  product: Product;
  quote: Record<string, string>;
  countries: { code: string; name: string }[];
  reasonLabel: string;
  onClose: () => void;
}) {
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);
  const [accepted, setAccepted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const firstField = useRef<HTMLInputElement>(null);
  const set = (key: CustomerKey, value: string) => setCustomer((current) => ({ ...current, [key]: value }));
  const { name, tier } = nameOf(product);

  // Lock the page behind the dialog, focus the first field, close with Escape.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    firstField.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sending) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, sending]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSending(true);
    try {
      const response = await fetch("/api/hmr/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quote,
          productId: product.productId,
          insuranceCompany: product.insuranceCompany,
          customer,
          acceptedDocuments: accepted,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.approvalUrl) throw new Error(data?.error || "The booking could not be started.");
      window.location.href = data.approvalUrl;
    } catch (bookingError) {
      setError((bookingError as Error).message);
      setSending(false);
    }
  };

  const field = (
    key: CustomerKey,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> & { ref?: React.Ref<HTMLInputElement> } = {},
  ) => (
    <label className="block">
      <span className={labelClass}>{label}</span>
      <input value={customer[key]} onChange={(e) => set(key, e.target.value)} className={inputClass} {...props} />
    </label>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="hmr-booking-title">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={() => !sending && onClose()}
        className="absolute inset-0 cursor-default bg-gray-950/70 backdrop-blur-md"
      />

      <form
        onSubmit={submit}
        className="relative flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-3xl"
      >
        {/* Summary */}
        <div className="relative shrink-0 bg-gradient-to-br from-[#5b0894] via-[#820ad1] to-[#a855f7] px-6 pb-5 pt-6 text-white">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-1.5 text-white transition hover:bg-white/25"
          >
            <X size={18} />
          </button>
          <p className="text-xs font-semibold uppercase tracking-wider text-white/70">Book your insurance</p>
          <h3 id="hmr-booking-title" className="mt-1 pr-10 text-xl font-black leading-tight">
            {name}
            {tier ? <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 align-middle text-xs font-bold">{tier}</span> : null}
          </h3>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="text-sm text-white/85">
              <p className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} /> {shortDate(product.contractBegin)} – {shortDate(product.contractEnd)}
              </p>
              {reasonLabel ? <p className="mt-0.5 text-white/70">{reasonLabel}</p> : null}
            </div>
            <p className="text-3xl font-black">{money(product.premium, product.currency)}</p>
          </div>
        </div>

        {/* Details */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <p className="text-sm font-bold text-gray-900">Insured person</p>
          <p className="text-xs text-gray-500">As in the passport. Your confirmation and documents go to this email.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {field("givenName", "First name", { required: true, autoComplete: "given-name", maxLength: 60, ref: firstField })}
            {field("surname", "Last name", { required: true, autoComplete: "family-name", maxLength: 60 })}
            {field("email", "Email", { required: true, type: "email", autoComplete: "email", maxLength: 120 })}
            {field("telephone", "Phone (optional)", { type: "tel", autoComplete: "tel", maxLength: 30, placeholder: "+49 …" })}
          </div>

          <p className="mt-6 text-sm font-bold text-gray-900">Address</p>
          <p className="text-xs text-gray-500">Your address in Germany, or your home address if you don&apos;t have one yet.</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_110px]">
            {field("streetName", "Street", { required: true, autoComplete: "address-line1", maxLength: 100 })}
            {field("streetNumber", "No.", { required: true, maxLength: 20 })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {field("postalCode", "Postal code", { required: true, autoComplete: "postal-code", maxLength: 10 })}
            {field("cityName", "City", { required: true, autoComplete: "address-level2", maxLength: 100 })}
            <label className="block">
              <span className={labelClass}>Country</span>
              <select required value={customer.countryIsoCode} onChange={(e) => set("countryIsoCode", e.target.value)} className={inputClass}>
                <option value="DE">Germany</option>
                {countries.map((country) => (
                  <option key={country.code} value={country.code}>
                    {country.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
            <input
              type="checkbox"
              required
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#820ad1]"
            />
            <span>
              I have read the product information and insurance terms and want to book this insurance.
              {product.documents.length ? (
                <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {product.documents.map((document) => (
                    <a
                      key={document.type}
                      href={document.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#820ad1] hover:underline"
                    >
                      <FileText size={12} /> {document.label}
                    </a>
                  ))}
                </span>
              ) : null}
            </span>
          </label>
        </div>

        {/* Action – the error sits here so it is always visible */}
        <div className="shrink-0 border-t border-gray-100 bg-white px-6 py-4">
          {error ? (
            <p role="alert" className="mb-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={sending}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#820ad1] to-[#a855f7] text-sm font-semibold text-white shadow-lg shadow-[#820ad1]/25 transition hover:brightness-110 disabled:opacity-60"
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}
            {sending ? "Reserving your insurance…" : `Continue to secure payment · ${money(product.premium, product.currency)}`}
          </button>
          <p className="mt-2 text-center text-xs text-gray-500">
            You pay on HanseMerkur&apos;s secure page – we never see your card or bank details.
          </p>
        </div>
      </form>
    </div>
  );
}
