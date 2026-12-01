"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, CalendarCheck, Check, Landmark, Lock, Wallet } from "lucide-react";

import { BLOCKED_ACCOUNT_MONTHLY_REQUIRED } from "@/lib/blockedAccount/config";

const euro = (amount: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

/** Top of insurbe.com/blocked-account. */
export default function BlockedAccountHero() {
  const reduceMotion = useReducedMotion();
  const yearly = BLOCKED_ACCOUNT_MONTHLY_REQUIRED * 12;

  return (
    <section className="relative overflow-hidden px-4 pb-16 pt-12 sm:px-8 sm:pt-16 lg:px-18">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -left-24 top-0 h-80 w-80 rounded-full bg-purple-200/40 blur-3xl" />
        <div className="absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-fuchsia-200/30 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e9d7ff] bg-white px-3 py-1 text-xs font-semibold text-[#820ad1] shadow-sm">
            <Landmark size={13} /> Blocked account for Germany
          </span>
          <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight text-gray-900 sm:text-5xl">
            Your blocked account for the <span className="text-[#820ad1]">German student visa</span> – without the stress
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-600">
            Most international students need a blocked account (Sperrkonto) to get their visa. Plan your amount in seconds and
            we&apos;ll guide you through opening it – together with the health insurance you need anyway.
          </p>

          <ul className="mt-6 space-y-2 text-gray-700">
            {[
              "See exactly how much you need to deposit",
              "Personal help from the InsurBe team",
              "Health insurance and blocked account from one place",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check size={18} className="mt-0.5 shrink-0 text-emerald-600" /> {item}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#blocked-account-planner"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#820ad1] to-[#a855f7] px-7 text-sm font-semibold text-white shadow-lg shadow-[#820ad1]/25 transition hover:brightness-110"
            >
              Calculate my amount <ArrowDown size={16} />
            </a>
            <a
              href="#blocked-account-how"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-[#e3cdfb] bg-white px-7 text-sm font-semibold text-[#820ad1] transition hover:bg-[#faf5ff]"
            >
              How it works
            </a>
          </div>
        </motion.div>

        {/* Illustrated account card */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="relative mx-auto w-full max-w-md"
          aria-hidden
        >
          <div className="rounded-[28px] bg-gradient-to-br from-[#5b0894] via-[#820ad1] to-[#a855f7] p-7 text-white shadow-[0_30px_70px_-25px_rgba(130,10,209,0.6)]">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-white/80">Blocked account</p>
              <Lock size={18} className="text-white/80" />
            </div>
            <p className="mt-6 text-xs uppercase tracking-wider text-white/70">Required for 12 months</p>
            <p className="mt-1 text-4xl font-black">{euro(yearly)}</p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-2xl bg-white/15 p-3">
                <Wallet size={16} className="text-white/80" />
                <p className="mt-2 font-bold">{euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)}</p>
                <p className="text-xs text-white/70">paid out monthly</p>
              </div>
              <div className="rounded-2xl bg-white/15 p-3">
                <CalendarCheck size={16} className="text-white/80" />
                <p className="mt-2 font-bold">12 payouts</p>
                <p className="text-xs text-white/70">after you arrive</p>
              </div>
            </div>
          </div>
          <div className="absolute -bottom-5 -left-4 rounded-2xl border border-gray-100 bg-white px-4 py-3 shadow-xl">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Visa ready</p>
            <p className="text-sm font-bold text-gray-900">Proof of funds ✓</p>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
