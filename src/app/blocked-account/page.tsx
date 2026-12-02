import type { Metadata } from "next";

import { getCountriesCollection } from "@/lib/countries";
import BlockedAccountHero from "./BlockedAccountHero";
import BlockedAccountPlanner from "./BlockedAccountPlanner";
import { BlockedAccountBenefits, BlockedAccountFeatures, BlockedAccountStudentInfo } from "./BlockedAccountSections";

export const metadata: Metadata = {
  title: "Blocked Account for Germany (Sperrkonto) | InsurBe",
  description:
    "Plan your blocked account for the German student visa, see the full amount with fees and get personal help opening it – together with your health insurance.",
};

/** Countries for "You live in" on the lead form. */
async function blockedAccountCountries() {
  try {
    const countries = await getCountriesCollection();
    return countries
      .filter((country) => country.cca2 && country.cca2 !== "DE" && country.name?.common)
      .map((country) => ({ code: country.cca2, name: country.name.common }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

/** insurbe.com/blocked-account – everything for this page lives in this folder and src/lib/blockedAccount. */
export default async function BlockedAccountPage() {
  const countries = await blockedAccountCountries();
  return (
    <main>
      <BlockedAccountHero />
      <BlockedAccountFeatures />
      <BlockedAccountBenefits />
      <BlockedAccountStudentInfo />
      <BlockedAccountPlanner countries={countries} />
    </main>
  );
}
