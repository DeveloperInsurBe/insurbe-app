// Safe for client components: no server-only imports.

export const COMMISSION_STATUSES = [
  "Pending",
  "Approved",
  "Paid",
  "Rejected",
  "Not Eligible",
] as const;

export type ApplicationRow = {
  id: string;
  orderId: string;
  createdAt: string;
  status: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  product: string;
  kind: "TK" | "DAK" | "HMR" | "private";
  source: "direct" | "partner" | "agent";
  referrer: string;
  commission: number;
  commissionStatus: string;
  extra: [string, string][];
  /** DAK provider portal review state (DAK applications only). */
  dak: { caseNumber: string; status: string } | null;
  /** HanseMerkur policy document link (HanseMerkur bookings only). */
  policyUrl?: string | null;
  /** TK status from TK's status API (TK applications sent via the API only). */
  tk?: {
    insuranceApplicationId: string;
    status: string | null;
    label: string | null;
    commissionStatus: string | null;
    actions: string[];
    checkedAt: string | null;
    /** Admin can still send documents to TK (feature on, application open at TK). */
    canUpload: boolean;
    needsPhoto: boolean;
    uploads: { at: string; by: string; files: string[]; comment?: string; ok: boolean; error?: string }[];
  } | null;
};
