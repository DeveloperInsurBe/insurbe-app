"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, ClipboardList, FileCheck2, HeartPulse, Landmark, MessageCircle, PiggyBank, Plane, Receipt, UserRound } from "lucide-react";

import { BLOCKED_ACCOUNT_MONTHLY_REQUIRED } from "@/lib/blockedAccount/config";

const euro = (amount: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

const BLOCKED_ACCOUNT_STEPS = [
  { icon: ClipboardList, title: "Plan your amount", text: "Use the calculator to see how much you need for your stay, fees included." },
  { icon: MessageCircle, title: "Talk to us", text: "Leave your details. Our team contacts you and explains the next steps." },
  { icon: PiggyBank, title: "Open & deposit", text: "Open your blocked account online and transfer the amount from home." },
  { icon: FileCheck2, title: "Get your visa", text: "Use the confirmation as proof of funds for your visa appointment." },
];

const BLOCKED_ACCOUNT_REASONS = [
  { icon: UserRound, title: "Personal help", text: "A real person from InsurBe guides you – no chatbot, no call centre maze." },
  { icon: Receipt, title: "Clear costs", text: "You see the full amount and the fees before anything is opened." },
  { icon: HeartPulse, title: "Insurance included", text: "Blocked account and the health insurance you need for your visa and enrolment, from one team." },
];

const BLOCKED_ACCOUNT_FAQS = [
  {
    q: "What is a blocked account?",
    a: "A blocked account (Sperrkonto) is a special bank account for international students. You deposit the money for your stay before you travel; after you arrive in Germany, a fixed amount is paid out to you every month. It shows the German authorities that you can pay your living costs.",
  },
  {
    q: "How much money do I need?",
    a: `For a student visa you currently need ${euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)} per month – ${euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED * 12)} for 12 months. The authorities adjust this amount from time to time, and some embassies have their own rules, so please check the requirements of your embassy.`,
  },
  {
    q: "When should I open it?",
    a: "Before your visa appointment – the embassy usually wants to see the confirmation of the blocked account with your application. Opening and depositing can take a few days, so start early.",
  },
  {
    q: "How do I get my money in Germany?",
    a: "After you arrive and open a regular German current account, the monthly amount is transferred to you every month until the blocked amount is used up.",
  },
  {
    q: "What if my visa is refused?",
    a: "Banks usually pay the money back if your visa is refused, sometimes minus a fee. We explain the conditions of the bank before you open the account.",
  },
  {
    q: "Does InsurBe open the account itself?",
    a: "No – the account is opened with a licensed bank. InsurBe helps you choose, prepares you for the application and answers your questions, and we can arrange your health insurance at the same time.",
  },
];

export default function BlockedAccountInfo() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const reduceMotion = useReducedMotion();

  return (
    <>
      {/* WHO NEEDS IT */}
      <section className="px-4 py-16 sm:px-8 sm:py-20 lg:px-18">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">Who needs a blocked account?</h2>
            <p className="mt-4 text-gray-600">
              If you come to Germany from outside the EU to study, look for a job or take a language course, the embassy
              usually asks for proof that you can pay your living costs. A blocked account is the most common way to show it.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[
              { icon: Landmark, title: "International students", text: "Bachelor, Master or PhD" },
              { icon: Plane, title: "Job seekers", text: "Opportunity card and job search visa" },
              { icon: ClipboardList, title: "Language courses", text: "Preparatory and language course visa" },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-center gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f5edfd] text-[#820ad1]">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="font-semibold text-gray-900">{title}</p>
                  <p className="text-sm text-gray-500">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="blocked-account-how" className="scroll-mt-20 bg-[#faf8ff] px-4 py-16 sm:px-8 sm:py-20 lg:px-18">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {BLOCKED_ACCOUNT_STEPS.map(({ icon: Icon, title, text }, index) => (
              <motion.li
                key={title}
                initial={reduceMotion ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-60px" }}
                transition={{ duration: 0.45, delay: index * 0.08 }}
                className="relative rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"
              >
                <span className="absolute right-5 top-4 text-4xl font-black text-gray-100" aria-hidden>
                  {index + 1}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5edfd] text-[#820ad1]">
                  <Icon size={22} />
                </span>
                <h3 className="mt-4 font-bold text-gray-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* WHY INSURBE */}
      <section className="px-4 py-16 sm:px-8 sm:py-20 lg:px-18">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">Why with InsurBe?</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {BLOCKED_ACCOUNT_REASONS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-3xl border border-[#efe3fb] bg-gradient-to-b from-white to-[#faf5ff] p-6">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#820ad1] text-white shadow-lg shadow-[#820ad1]/25">
                  <Icon size={22} />
                </span>
                <h3 className="mt-4 text-lg font-bold text-gray-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-[#faf8ff] px-4 py-16 sm:px-8 sm:py-20 lg:px-18">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">Questions & answers</h2>
          <div className="mt-8 space-y-3">
            {BLOCKED_ACCOUNT_FAQS.map((faq, index) => {
              const open = openFaq === index;
              return (
                <div key={faq.q} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : index)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-gray-900"
                  >
                    {faq.q}
                    <ChevronDown size={18} className={`shrink-0 text-[#820ad1] transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {open ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                      >
                        <p className="px-5 pb-5 text-sm leading-relaxed text-gray-600">{faq.a}</p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
