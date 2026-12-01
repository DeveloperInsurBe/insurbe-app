"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { BLOCKED_ACCOUNT_LEAD_STATUSES, type BlockedAccountLeadStatus } from "@/lib/blockedAccount/config";

/** Status dropdown for one blocked account lead (admin). */
export default function BlockedAccountLeadStatusSelect({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [value, setValue] = useState(status);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const change = async (next: string) => {
    const previous = value;
    setValue(next);
    setSaving(true);
    setFailed(false);
    const response = await fetch(`/api/admin/blocked-account-leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    }).catch(() => null);
    setSaving(false);
    if (!response?.ok) {
      setValue(previous);
      setFailed(true);
      return;
    }
    router.refresh();
  };

  return (
    <div>
      <select
        value={value}
        disabled={saving}
        onChange={(event) => change(event.target.value)}
        className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-semibold text-gray-700 disabled:opacity-60"
      >
        {(Object.keys(BLOCKED_ACCOUNT_LEAD_STATUSES) as BlockedAccountLeadStatus[]).map((key) => (
          <option key={key} value={key}>
            {BLOCKED_ACCOUNT_LEAD_STATUSES[key]}
          </option>
        ))}
      </select>
      {failed ? <p className="mt-1 text-[11px] text-red-600">Not saved</p> : null}
    </div>
  );
}
