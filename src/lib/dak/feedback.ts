/** Feedback button in the DAK portal: types, statuses and labels (shared by portal, API and admin). */

export const DAK_FEEDBACK_TYPES = ["issue", "improvement", "idea", "question"] as const;
export type DakFeedbackType = (typeof DAK_FEEDBACK_TYPES)[number];

export const DAK_FEEDBACK_TYPE_LABEL: Record<DakFeedbackType, string> = {
  issue: "Issue",
  improvement: "Improvement",
  idea: "New idea",
  question: "Question",
};

export const DAK_FEEDBACK_SCOPES = ["page", "portal"] as const;
export type DakFeedbackScope = (typeof DAK_FEEDBACK_SCOPES)[number];

export const DAK_FEEDBACK_STATUSES = ["new", "in_progress", "done"] as const;
export type DakFeedbackStatus = (typeof DAK_FEEDBACK_STATUSES)[number];

export const DAK_FEEDBACK_STATUS_LABEL: Record<DakFeedbackStatus, string> = {
  new: "New",
  in_progress: "In progress",
  done: "Done",
};

export const DAK_FEEDBACK_MAX_MESSAGE = 3000;
/** Per reviewer and hour, so a stuck button cannot flood the inbox. */
export const DAK_FEEDBACK_HOURLY_LIMIT = 20;

export const isDakFeedbackType = (value: unknown): value is DakFeedbackType =>
  (DAK_FEEDBACK_TYPES as readonly unknown[]).includes(value);
export const isDakFeedbackScope = (value: unknown): value is DakFeedbackScope =>
  (DAK_FEEDBACK_SCOPES as readonly unknown[]).includes(value);
export const isDakFeedbackStatus = (value: unknown): value is DakFeedbackStatus =>
  (DAK_FEEDBACK_STATUSES as readonly unknown[]).includes(value);

/** Only portal paths are stored (no query string, no other sites). */
export function cleanDakPagePath(value: unknown) {
  const path = String(value || "").split(/[?#]/)[0].trim().slice(0, 300);
  return /^\/dak-portal(\/[\w\-./%]*)?$/.test(path) ? path : null;
}

/** "/dak-portal/applications/IB-DAK-002" → "IB-DAK-002", for a link to the admin case page. */
export function dakFeedbackCaseNumber(pagePath: string | null) {
  const match = pagePath?.match(/^\/dak-portal\/applications\/([^/]+)/);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}
