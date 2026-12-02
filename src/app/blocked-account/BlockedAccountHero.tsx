"use client";

import Image from "next/image";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight, BadgeCheck, CalendarClock, Clock, Landmark, ShieldCheck, Wallet } from "lucide-react";

import { BLOCKED_ACCOUNT_MONTHLY_REQUIRED } from "@/lib/blockedAccount/config";

const euro = (amount: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

const blockedAccountHeroContainer: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.15 } } };
const blockedAccountHeroFadeUp: Variants = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.25, 0.1, 0.25, 1] } },
};

const BLOCKED_ACCOUNT_TRUST_POINTS = [
  { icon: ShieldCheck, label: "Visa-compliant" },
  { icon: Clock, label: "Set up in 10 minutes" },
  { icon: BadgeCheck, label: "Transparent fees" },
];

/** Top of insurbe.com/blocked-account (layout follows the Pluro blocked account page). */
export default function BlockedAccountHero() {
  const reduceMotion = useReducedMotion();
  const yearly = BLOCKED_ACCOUNT_MONTHLY_REQUIRED * 12;

  return (
    <section className="relative w-full overflow-hidden bg-gradient-to-br from-[#f3e8ff] via-white to-white">
      <div
        className="absolute inset-0 opacity-60"
        aria-hidden
        style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, rgba(130,10,209,0.10) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 md:px-6 md:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
        <motion.div variants={blockedAccountHeroContainer} initial={reduceMotion ? false : "hidden"} animate="show">
          <motion.span
            variants={blockedAccountHeroFadeUp}
            className="inline-flex items-center gap-2 rounded-full border border-[#820ad1]/20 bg-white px-4 py-1.5 text-sm font-semibold text-[#820ad1] shadow-sm"
          >
            <Landmark size={15} />
            Fast • Fully Digital • Best Value
          </motion.span>

          <motion.h1
            variants={blockedAccountHeroFadeUp}
            className="mt-6 text-4xl font-extrabold leading-[1.05] text-gray-900 md:text-6xl"
          >
            Your Blocked Account <br />
            <span className="text-[#820ad1]">for Germany</span>
          </motion.h1>

          <motion.p variants={blockedAccountHeroFadeUp} className="mt-6 max-w-lg text-base text-gray-600 md:text-lg">
            Open your blocked account quickly and manage everything online — secure, simple, and built for international
            students.
          </motion.p>

          <motion.div variants={blockedAccountHeroFadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="#blocked-account-planner"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#820ad1] px-8 py-4 font-semibold text-white shadow-[0_12px_28px_rgba(130,10,209,0.3)] transition hover:-translate-y-0.5 hover:bg-[#6a08ab]"
            >
              Open Now <ArrowRight size={18} />
            </a>
            <a
              href="/products/visaSeakers"
              className="inline-flex items-center justify-center rounded-2xl border border-gray-900/15 bg-white px-8 py-4 font-semibold text-gray-900 transition hover:border-[#820ad1] hover:text-[#820ad1]"
            >
              Add health insurance
            </a>
          </motion.div>

          <motion.div variants={blockedAccountHeroFadeUp} className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
            {BLOCKED_ACCOUNT_TRUST_POINTS.map(({ icon: Icon, label }) => (
              <span key={label} className="inline-flex items-center gap-2 text-sm font-medium text-gray-700">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#820ad1] shadow-sm">
                  <Icon size={16} />
                </span>
                {label}
              </span>
            ))}
          </motion.div>
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: 60 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: [0.25, 0.1, 0.25, 1] }}
          className="relative mx-auto w-full max-w-[520px]"
        >
          <motion.div
            aria-hidden
            animate={reduceMotion ? undefined : { scale: [1, 1.15, 1] }}
            transition={{ duration: 6, repeat: Infinity }}
            className="absolute -right-8 -top-8 h-64 w-64 rounded-full bg-[#820ad1]/20 blur-3xl"
          />

          <div className="relative h-[380px] overflow-hidden rounded-[32px] border-4 border-white shadow-[0_30px_60px_-20px_rgba(60,10,100,0.35)] md:h-[500px]">
            <Image
              src="/blocked-account/blocked-account-hero.jpg"
              alt="Student happily opening her blocked account online"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 520px"
              className="object-cover object-[68%_center]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#3b0764]/40 via-transparent to-transparent" />
          </div>

          <motion.div
            animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -left-2 top-6 rounded-2xl border border-[#820ad1]/10 bg-white/95 px-4 py-3 shadow-[0_12px_28px_rgba(130,10,209,0.15)] backdrop-blur sm:-left-8"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-green-100 text-green-600">
                <BadgeCheck size={18} />
              </span>
              <div>
                <p className="text-xs text-gray-500">Account status</p>
                <p className="text-sm font-semibold text-gray-900">Visa confirmation ready</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            animate={reduceMotion ? undefined : { y: [0, 8, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            className="absolute -right-2 bottom-6 w-[230px] rounded-2xl bg-[#3b0764] p-4 text-white shadow-[0_20px_40px_rgba(59,7,100,0.4)] sm:-right-8"
          >
            <div className="flex items-center justify-between text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <Wallet size={14} /> Blocked amount
              </span>
              <span>12 months</span>
            </div>
            <p className="mt-1 text-2xl font-bold">{euro(yearly)}</p>
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs">
              <CalendarClock size={14} className="text-[#e9d5ff]" />
              <span>{euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)} paid out monthly</span>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
