/**
 * Admin status-update core — pure business logic shared by the web action
 * (`app/admin/feedback/actions.ts:updateFeedbackStatus`) and the MCP tool
 * (`lib/mcp/tools/admin-update-status.ts:feedback_center_update_status`).
 *
 * Contract:
 *   - **No FormData, no redirect, no Next-specific concerns.** Caller is
 *     responsible for auth resolution (admin role) and downstream side
 *     effects like `revalidatePath` or auto-creating GitHub issues.
 *   - Caller MUST already have validated that the user is an ADMIN. This
 *     module trusts `adminUserId` to belong to an admin and enforces the
 *     `isOfficial: true` flag on the optional note unconditionally.
 *   - Status update + STATUS_CHANGE notifications are written inside a
 *     single Prisma transaction so partial state cannot leak.
 *   - When the status does NOT change (idempotent re-apply), the row is
 *     still updated (resolvedAt may need recomputing) but no STATUS_CHANGE
 *     notifications are emitted — mirrors the web-UI behavior at
 *     `app/admin/feedback/actions.ts:84`.
 *   - `resolvedAt` is set to `now()` when the new status is terminal
 *     (FIXED, SHIPPED, COMPLETED, DECLINED, NOT_A_BUG) and reset to `null`
 *     otherwise — preserves the historical web-action invariant used by
 *     `isWithinReopenWindow`.
 *   - The optional `note` is appended via `addCommentCore` in a follow-up
 *     transaction (after the status change commits). This separates the
 *     two concerns: status fan-out lands first, then the official admin
 *     comment with its own MENTION/NEW_COMMENT fan-out. If the note step
 *     fails after the status update commits, the admin can re-add the
 *     note manually — the status change is preserved.
 *   - The web action's GitHub auto-issue-creation side effect is NOT
 *     handled here. It remains a wrapper-only concern (see actions.ts).
 *
 * Errors (literal strings — callers translate to their preferred surface):
 *   - "feedback_not_found"
 */
import { NotificationType, type FeedbackStatus } from "@prisma/client";

import { prisma } from "@/lib/db";
import { addCommentCore } from "@/lib/feedback/comment-core";
import { isTerminalStatus } from "@/lib/feedback/reopen";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";

export interface UpdateFeedbackStatusArgs {
  /** Authenticated admin user id — caller MUST verify ADMIN role. */
  adminUserId: string;
  feedbackId: string;
  /** Target status. Validation of the enum lives at the caller's Zod layer. */
  status: FeedbackStatus;
  /**
   * Optional admin note to post as an official comment. When provided and
   * non-empty, this becomes a `Comment.isOfficial = true` row attributed to
   * the admin, with full notification fan-out via `addCommentCore`.
   */
  note?: string;
}

export interface UpdateFeedbackStatusResult {
  feedbackId: string;
  /** Status BEFORE the update (handy for callers building diff messages). */
  previousStatus: FeedbackStatus;
  /** Status AFTER the update — equals `args.status`. */
  newStatus: FeedbackStatus;
  /** True iff `previousStatus !== newStatus`. */
  statusChanged: boolean;
  /**
   * Number of STATUS_CHANGE notifications inserted (excludes the admin
   * caller and any duplicates between author + watchers).
   */
  notificationsSent: number;
  /** Set when `args.note` was provided and the comment row was created. */
  officialCommentId?: string;
}

/**
 * Apply a status change with full STATUS_CHANGE notification fan-out and
 * an optional official admin comment. See module docstring for invariants.
 */
export async function updateFeedbackStatusCore(
  args: UpdateFeedbackStatusArgs,
): Promise<UpdateFeedbackStatusResult> {
  const { adminUserId, feedbackId, status, note } = args;

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { id: true, status: true, authorId: true },
  });
  if (!feedback) {
    throw new Error("feedback_not_found");
  }

  const previousStatus = feedback.status;
  const statusChanged = previousStatus !== status;
  const resolvedAtUpdate = isTerminalStatus(status)
    ? { resolvedAt: new Date() }
    : { resolvedAt: null };

  const transactional = await prisma.$transaction(async (tx) => {
    await tx.feedback.update({
      where: { id: feedbackId },
      data: { status, ...resolvedAtUpdate },
    });

    let notificationsSent = 0;
    if (statusChanged) {
      const recipientIds = await getFeedbackRecipientIds(tx, {
        feedbackId,
        authorId: feedback.authorId,
        actorUserId: adminUserId,
      });

      if (recipientIds.length > 0) {
        const created = await tx.notification.createMany({
          data: recipientIds.map((userId) => ({
            userId,
            feedbackId,
            type: NotificationType.STATUS_CHANGE,
            statusFrom: previousStatus,
            statusTo: status,
          })),
        });
        notificationsSent = created.count;
      }
    }

    return { notificationsSent };
  });

  let officialCommentId: string | undefined;
  if (typeof note === "string" && note.length > 0) {
    const result = await addCommentCore({
      userId: adminUserId,
      callerRole: "ADMIN",
      feedbackId,
      content: note,
      isOfficial: true,
    });
    officialCommentId = result.commentId;
  }

  return {
    feedbackId,
    previousStatus,
    newStatus: status,
    statusChanged,
    notificationsSent: transactional.notificationsSent,
    officialCommentId,
  };
}
