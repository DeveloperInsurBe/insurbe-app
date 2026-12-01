import Link from "next/link";

import {
  BLOCKED_ACCOUNT_LEAD_STATUSES,
  blockedAccountTotal,
  isBlockedAccountLeadStatus,
  type BlockedAccountLeadStatus,
} from "@/lib/blockedAccount/config";
import { prisma } from "@/lib/prisma";
import BlockedAccountLeadStatusSelect from "./BlockedAccountLeadStatusSelect";

export const dynamic = "force-dynamic";

const formatDate = (date: Date) =>
  date.toLocaleString("de-DE", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });
const euro = (amount: number) => new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(amount);

/** Super Admin: leads from insurbe.com/blocked-account. (Admin login is checked by the (protected) layout.) */
export default async function AdminBlockedAccountLeadsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const filter: BlockedAccountLeadStatus | "all" = isBlockedAccountLeadStatus(show) ? show : "all";

  const [leads, grouped] = await Promise.all([
    prisma.blockedAccountLead.findMany({
      where: filter === "all" ? {} : { status: filter },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.blockedAccountLead.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(grouped.map((row) => [row.status, row._count._all]));
  const totalCount = grouped.reduce((sum, row) => sum + row._count._all, 0);

  const tabs: { key: BlockedAccountLeadStatus | "all"; label: string; count: number }[] = [
    { key: "all", label: "All", count: totalCount },
    ...(Object.keys(BLOCKED_ACCOUNT_LEAD_STATUSES) as BlockedAccountLeadStatus[]).map((key) => ({
      key,
      label: BLOCKED_ACCOUNT_LEAD_STATUSES[key],
      count: counts[key] ?? 0,
    })),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Blocked account leads</h1>
        <p className="text-sm text-gray-500">
          Requests from{" "}
          <Link href="/blocked-account" target="_blank" className="font-semibold text-primary hover:underline">
            insurbe.com/blocked-account
          </Link>
          . Contact the customer, then update the status.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Link
            key={tab.key}
            href={tab.key === "all" ? "/admin/blocked-account-leads" : `/admin/blocked-account-leads?show=${tab.key}`}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              filter === tab.key ? "bg-primary text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50"
            }`}
          >
            {tab.label} <span className="opacity-70">({tab.count})</span>
          </Link>
        ))}
      </div>

      {leads.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">No leads here yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-3">Received</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Plan</th>
                <th className="px-4 py-3">Start</th>
                <th className="px-4 py-3">Partner</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {leads.map((lead) => (
                <tr key={lead.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">{formatDate(lead.createdAt)}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-gray-900">
                      {lead.firstName} {lead.lastName}
                    </p>
                    <a href={`mailto:${lead.email}`} className="text-primary hover:underline">
                      {lead.email}
                    </a>
                    {lead.phone ? <p className="text-gray-500">{lead.phone}</p> : null}
                    {lead.countryOfResidence ? <p className="text-xs text-gray-400">Lives in {lead.countryOfResidence}</p> : null}
                    {lead.message ? <p className="mt-1 max-w-xs whitespace-pre-line text-xs text-gray-600">“{lead.message}”</p> : null}
                    {!lead.teamEmailSentAt || !lead.confirmationSentAt ? (
                      <p className="mt-1 text-[11px] font-semibold text-amber-700">
                        {!lead.confirmationSentAt ? "Confirmation email not sent" : "Team email not sent"}
                      </p>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                    {lead.monthlyAmount && lead.durationMonths ? (
                      <>
                        {euro(lead.monthlyAmount)} × {lead.durationMonths}
                        <p className="text-xs text-gray-500">{euro(blockedAccountTotal(lead.monthlyAmount, lead.durationMonths).total)} total</p>
                      </>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">{lead.plannedStart ?? "–"}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">{lead.partnerId ?? "–"}</td>
                  <td className="px-4 py-3">
                    <BlockedAccountLeadStatusSelect id={lead.id} status={lead.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
