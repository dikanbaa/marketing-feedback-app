import type { FeedbackStatus } from "@prisma/client";

export const TERMINAL_STATUSES: FeedbackStatus[] = [
  "FIXED",
  "SHIPPED",
  "COMPLETED",
  "DECLINED",
  "NOT_A_BUG",
];

export const REOPEN_WINDOW_DAYS = 30;

export const REOPEN_TARGET_STATUS: FeedbackStatus = "UNDER_REVIEW";

export function isTerminalStatus(status: FeedbackStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

// Falls back to updatedAt for items resolved before the resolvedAt migration
export function isWithinReopenWindow(
  resolvedAt: Date | null,
  updatedAt: Date
): boolean {
  const reference = resolvedAt ?? updatedAt;
  const windowMs = REOPEN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - reference.getTime() <= windowMs;
}
