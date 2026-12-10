/**
 * DAK reviewer email preferences (Account → Notifications). Shared by the
 * email sender, the API and the portal UI, so keep it free of server imports.
 * Every switch is on by default: a reviewer only stops getting an email after
 * turning it off. The bell in the portal is not affected.
 */

export type DakReviewerAlertKind = "new_application" | "customer_response" | "address_updated" | "request_overdue";

export type DakEmailPrefColumn =
  | "dakEmailNewApplication"
  | "dakEmailCustomerReply"
  | "dakEmailGermanAddress"
  | "dakEmailRequestOverdue";

export const DAK_EMAIL_PREFS: {
  kind: DakReviewerAlertKind;
  column: DakEmailPrefColumn;
  label: string;
  description: string;
}[] = [
  {
    kind: "new_application",
    column: "dakEmailNewApplication",
    label: "New applications",
    description: "When a customer submits a new DAK application.",
  },
  {
    kind: "customer_response",
    column: "dakEmailCustomerReply",
    label: "Customer replies",
    description: "When a customer answers your information request.",
  },
  {
    kind: "request_overdue",
    column: "dakEmailRequestOverdue",
    label: "Overdue information requests",
    description: "When the due date of your information request has passed and the customer has not replied.",
  },
  {
    kind: "address_updated",
    column: "dakEmailGermanAddress",
    label: "German address",
    description: "When a customer adds or changes their German address.",
  },
];

export type DakEmailPrefs = Record<DakEmailPrefColumn, boolean>;

export const prefColumnFor = (kind: DakReviewerAlertKind) =>
  DAK_EMAIL_PREFS.find((pref) => pref.kind === kind)!.column;

export const DAK_EMAIL_PREF_SELECT = {
  dakEmailNewApplication: true,
  dakEmailCustomerReply: true,
  dakEmailGermanAddress: true,
  dakEmailRequestOverdue: true,
} as const;
