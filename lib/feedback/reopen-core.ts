/**
 * Reopen-request creation core — caller-agnostic.
 *
 * Extracted from `app/api/feedback/[id]/reopen-request/route.ts` so both the
 * web-UI route and the MCP `feedback_center_request_reopen` tool share a single source
 * of truth for the closed-state check, duplicate-pending guard, transactional
 * creation, and admin notification fan-out.
 *
 * Contract:
 *   - Closed statuses: DECLINED, COMPLETED, FIXED, NOT_A_BUG. SHIPPED is
 *     intentionally NOT closed — shipped features cannot be reopened.
 *   - Duplicate pending requests from the same user are rejected.
 *   - The ReopenRequest row and admin notifications are created atomically
 *     in the same transaction.
 *   - Caller is responsible for auth + Zod validation + any additional
 *     pre-checks (e.g. reopen-window, commenter-or-author for the web UI).
 *
 * Errors (literal strings — callers translate to their preferred surface):
 *   - "feedback_not_found"
 *   - "feedback_not_closed"
 *   - "reopen_request_already_pending"
 */
import { NotificationType, type FeedbackStatus } from "@prisma/client";

import { prisma } from "@/lib/db";

/**
 * Statuses that may be reopened. Mirrors the plan-spec'd CLOSED_STATUSES;
 * deliberately excludes SHIPPED (a shipped feature is not "closed" in the
 * reopen-able sense — it's released to users).
 */
export const CLOSED_STATUSES: FeedbackStatus[] = [
  "DECLINED",
  "COMPLETED",
  "FIXED",
  "NOT_A_BUG",
];

export interface CreateReopenRequestArgs {
  /** Authenticated requester id — never trust caller-supplied input. */
  userId: string;
  feedbackId: string;
  /** Caller must enforce length bounds via Zod (1–2000 chars). */
  reason: string;
}

export interface CreateReopenRequestResult {
  /** id of the created ReopenRequest row. */
  id: string;
  /**
   * Number of admin notifications inserted. Excludes the requester even if
   * the requester themselves is an admin (no self-notification).
   */
  notificationsSent: number;
}

/**
 * Create a reopen request and fan out REOPEN_REQUEST notifications to admins.
 *
 * Side-effects all run inside a single Prisma transaction — either the
 * request and notifications all land, or none do. The function does NOT
 * mutate the source feedback's status; admin review is required before the
 * status can transition (see `app/api/admin/reopen-requests/[requestId]`).
 */
export async function createReopenRequestCore(
  args: CreateReopenRequestArgs,
): Promise<CreateReopenRequestResult> {
  const { userId, feedbackId, reason } = args;

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { id: true, status: true },
  });
  if (!feedback) {
    throw new Error("feedback_not_found");
  }
  if (!CLOSED_STATUSES.includes(feedback.status)) {
    throw new Error("feedback_not_closed");
  }

  const existingPending = await prisma.reopenRequest.findFirst({
    where: { feedbackId, requesterId: userId, status: "PENDING" },
    select: { id: true },
  });
  if (existingPending) {
    throw new Error("reopen_request_already_pending");
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.reopenRequest.create({
      data: { feedbackId, requesterId: userId, reason },
      select: { id: true },
    });

    const admins = await tx.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    // Skip self-notification: a requester who is also an admin should not
    // receive their own REOPEN_REQUEST notification.
    const adminIds = admins.map((a) => a.id).filter((id) => id !== userId);

    let notificationsSent = 0;
    if (adminIds.length > 0) {
      const result = await tx.notification.createMany({
        data: adminIds.map((adminUserId) => ({
          userId: adminUserId,
          feedbackId,
          type: NotificationType.REOPEN_REQUEST,
        })),
      });
      notificationsSent = result.count;
    }

    return { id: created.id, notificationsSent };
  });
}
