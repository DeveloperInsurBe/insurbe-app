"use client";

import Image from "next/image";
import { motion, type Variants } from "framer-motion";

import { BLOCKED_ACCOUNT_COSTS, BLOCKED_ACCOUNT_MONTHLY_REQUIRED } from "@/lib/blockedAccount/config";

/* Sections of insurbe.com/blocked-account below the hero (layout follows the Pluro blocked account page). */

const euro = (amount: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

const blockedAccountContainer: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.16 } } };
const blockedAccountFadeUp: Variants = {
  hidden: { opacity: 0, y: 40 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.25, 0.1, 0.25, 1] } },
};

const BLOCKED_ACCOUNT_FEATURES = [
  { title: "Fair Pricing", desc: "Transparent and student-friendly pricing. Pay only for what you truly need.", icon: "💰" },
  { title: "Fast Account Opening", desc: "Get your blocked account ready quickly with a smooth digital process.", icon: "🚀" },
  { title: "High Acceptance Rate", desc: "Trusted and accepted by German embassies and consulates worldwide.", icon: "🤝" },
  { title: "Local Currency Transfer", desc: "Transfer funds in your local currency and save on international fees.", icon: "💱" },
];

const BLOCKED_ACCOUNT_BENEFITS = [
  { title: "Personal Dashboard", desc: "Access your own dashboard to track funds, manage documents, and stay in control." },
  { title: "Fast & Friendly Support", desc: "Get quick responses from our expert team whenever you need assistance." },
  { title: "You're in Good Hands", desc: "Trusted by thousands of international students with excellent satisfaction ratings." },
  { title: "Simple Product, Fair Price", desc: "We focus on essentials so you only pay for what truly matters." },
];

const openNowClass =
  "inline-flex items-center justify-center rounded-2xl px-8 py-4 font-semibold text-white shadow-md transition hover:scale-[1.03] active:scale-[0.97]";

/** "Open your German Blocked Account online" – four feature cards. */
export function BlockedAccountFeatures() {
  return (
    <section className="w-full bg-[#f7f0ff] py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6">
        <motion.h2
          variants={blockedAccountFadeUp}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
          className="text-center text-3xl font-bold leading-tight text-gray-900 md:text-5xl"
        >
          Open your <span className="text-[#820ad1]">German Blocked</span> Account online
        </motion.h2>

        <motion.div
          variants={blockedAccountContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="mt-12 grid gap-6 md:grid-cols-2"
        >
          {BLOCKED_ACCOUNT_FEATURES.map((item) => (
            <motion.div
              key={item.title}
              variants={blockedAccountFadeUp}
              whileHover={{ y: -6, scale: 1.02 }}
              className="flex items-start gap-5 rounded-3xl bg-white p-6 shadow-sm transition hover:shadow-md md:p-8"
            >
              <div className="flex h-[60px] min-w-[60px] items-center justify-center rounded-2xl border-2 border-[#820ad1] text-2xl">
                {item.icon}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 md:text-xl">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600 md:text-base">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        <div className="mt-14 flex justify-center">
          <a href="#blocked-account-planner" className={`${openNowClass} bg-gray-900 hover:bg-black`}>
            Create Blocked Account Now
          </a>
        </div>
      </div>
    </section>
  );
}

/** "# Student Benefits" box. */
export function BlockedAccountBenefits() {
  return (
    <section className="w-full bg-[#f7f0ff] pb-16 md:pb-24">
      <div className="mx-auto max-w-6xl px-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="rounded-[28px] bg-white/70 p-8 md:p-12"
        >
          <h2 className="mb-10 text-2xl font-bold text-gray-900 md:text-4xl">
            <span className="text-[#820ad1]">#</span> Student <span className="font-extrabold">Benefits</span>
          </h2>

          <motion.div
            variants={blockedAccountContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="grid gap-8 md:grid-cols-2 md:gap-12"
          >
            {BLOCKED_ACCOUNT_BENEFITS.map((item) => (
              <motion.div key={item.title} variants={blockedAccountFadeUp} className="flex items-start gap-4">
                <span className="mt-1 text-xl text-[#820ad1]">✓</span>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 md:text-xl">{item.title}</h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-gray-600 md:text-base">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

/** "Are you an international student…" with the 12-month cost estimate and the students photo. */
export function BlockedAccountStudentInfo() {
  const buffer = BLOCKED_ACCOUNT_COSTS.find((cost) => cost.key === "buffer")?.amount;
  const items = [
    `${euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED)} × 12 months = ${euro(BLOCKED_ACCOUNT_MONTHLY_REQUIRED * 12)}`,
    "Opening fee: Simple & transparent pricing",
    ...(buffer ? [`${euro(buffer)} buffer (returned with first payout)`] : []),
  ];

  return (
    <section className="w-full overflow-hidden bg-white">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-cols-2">
        <motion.div
          variants={blockedAccountContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-100px" }}
        >
          <motion.h2
            variants={blockedAccountFadeUp}
            className="text-3xl font-bold leading-tight text-gray-900 md:text-5xl"
          >
            Are you an international student who needs a <span className="text-[#820ad1]">blocked account</span> before
            starting your studies?
          </motion.h2>

          <motion.p variants={blockedAccountFadeUp} className="mt-6 max-w-xl text-sm leading-relaxed text-gray-600 md:text-base">
            The required monthly amount is regulated by German authorities. The total depends on your duration of stay, and
            you can easily extend it later.
          </motion.p>

          <motion.h3 variants={blockedAccountFadeUp} className="mt-8 text-lg font-semibold text-gray-900 md:text-xl">
            Estimated cost for a 12-month blocked account
          </motion.h3>

          <ul className="mt-4 space-y-3 text-sm text-gray-700 md:text-base">
            {items.map((item) => (
              <motion.li key={item} variants={blockedAccountFadeUp} className="flex items-start gap-3">
                <span className="font-bold text-[#820ad1]">✓</span>
                {item}
              </motion.li>
            ))}
          </ul>

          <motion.a
            variants={blockedAccountFadeUp}
            href="#blocked-account-planner"
            className="mt-8 inline-flex rounded-xl bg-[#820ad1] px-7 py-3 font-semibold text-white shadow-md transition hover:bg-[#6a08ab]"
          >
            Open Now
          </motion.a>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 60 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="relative flex h-[350px] w-full items-end justify-center md:h-[500px] lg:h-[550px]"
        >
          <motion.div
            aria-hidden
            animate={{ scale: [1, 1.15, 1] }}
            transition={{ duration: 6, repeat: Infinity }}
            className="absolute bottom-0 h-24 w-[80%] rounded-full bg-purple-200/60 blur-2xl"
          />
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            className="flex h-[350px] w-full items-end justify-center md:h-[500px]"
          >
            <Image
              src="/blocked-account/blocked-account-student.jpg"
              alt="Two international students on their university campus"
              width={600}
              height={600}
              sizes="(max-width: 1024px) 90vw, 600px"
              className="h-full w-auto rounded-2xl object-contain shadow-lg"
            />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
