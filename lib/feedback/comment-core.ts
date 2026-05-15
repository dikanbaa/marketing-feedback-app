/**
 * Comment creation core — pure business logic shared by the web action
 * (`app/actions/comment.ts`) and the MCP tool (`lib/mcp/tools/comment.ts`).
 *
 * Contract:
 *   - **No FormData, no redirect, no Next-specific concerns.** The caller is
 *     responsible for parsing, auth resolution, and downstream side effects
 *     like revalidation.
 *   - The `isOfficial` flag is **silently downgraded** to `false` for non-admin
 *     callers. This mirrors the long-standing web-UI behavior (see
 *     `app/actions/comment.ts:37`); throwing here would break that UX contract
 *     and the MCP tool's expectation.
 *   - Mention IDs are **deduped + self-removed** before insert. Self-mentions
 *     never produce a notification (per the existing pattern at
 *     `app/actions/comment.ts:50-52`).
 *   - Caller is expected to have already validated content length (Zod) and
 *     mention cap (max 20) — the schema in `lib/validations/schemas.ts` is
 *     the single source of truth.
 *   - Optional `screenshots` are inserted **inside the same transaction** as
 *     the comment, preserving atomicity. The MCP tool never passes
 *     screenshots; only the web action does. Screenshots are pre-processed
 *     `ScreenshotUpload` shapes — never raw FormData.
 *
 * Errors:
 *   - Throws `Error("feedback_not_found")` (literal string) when the
 *     `feedbackId` does not match an existing row. Callers translate this
 *     into their preferred error surface (HTTP 404, MCP `not_found`, or
 *     a redirect to `?error=comment_invalid`).
 */
import type { Prisma } from "@prisma/client";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import type { ScreenshotUpload } from "@/lib/feedback/uploads";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";

export interface AddCommentArgs {
  /** Authenticated user id — never trust caller-supplied input. */
  userId: string;
  /** Live role from DB (NOT the JWT). Drives the `isOfficial` admin gate. */
  callerRole: "USER" | "ADMIN";
  feedbackId: string;
  content: string;
  /**
   * If true AND `callerRole === "ADMIN"`, the comment is marked official.
   * For non-admins, the flag is silently downgraded to false (matches web UI).
   */
  isOfficial?: boolean;
  /** Mention recipients (User.id). Caller must enforce the 20-cap via Zod. */
  mentionIds?: string[];
  /**
   * Optional screenshot uploads to attach to this comment. Inserted inside
   * the same transaction as the comment for atomicity. The MCP tool does
   * NOT accept screenshots; only the web action passes this.
   */
  screenshots?: ScreenshotUpload[];
}

export interface AddCommentResult {
  commentId: string;
  /**
   * Number of notifications written across both fan-out paths
   * (mention + recipient). Useful for the MCP tool's success message.
   */
  notificationsSent: number;
  /** The effective `isOfficial` value AFTER the admin-gate downgrade. */
  isOfficial: boolean;
  /** Title of the parent feedback — handy for caller-rendered messages. */
  feedbackTitle: string;
}

/**
 * Insert a comment with full notification fan-out and gamification side
 * effects. See module docstring for invariants.
 */
export async function addCommentCore(
  args: AddCommentArgs,
): Promise<AddCommentResult> {
  const isOfficial = args.isOfficial === true && args.callerRole === "ADMIN";

  const feedback = await prisma.feedback.findUnique({
    where: { id: args.feedbackId },
    select: { authorId: true, title: true },
  });
  if (!feedback) {
    throw new Error("feedback_not_found");
  }

  const mentionIds = Array.from(
    new Set((args.mentionIds ?? []).map((id) => String(id)).filter(Boolean)),
  ).filter((id) => id !== args.userId);

  const screenshots = args.screenshots ?? [];

  const result = await prisma.$transaction(
    async (tx: Prisma.TransactionClient) => {
      const comment = await tx.comment.create({
        data: {
          feedbackId: args.feedbackId,
          content: args.content,
          isOfficial,
          userId: args.userId,
        },
        select: { id: true },
      });

      if (screenshots.length > 0) {
        await tx.screenshot.createMany({
          data: screenshots.map((screenshot) => ({
            ...screenshot,
            feedbackId: args.feedbackId,
            commentId: comment.id,
          })),
        });
      }

      let mentionsSent = 0;
      if (mentionIds.length > 0) {
        const created = await tx.notification.createMany({
          data: mentionIds.map((userId) => ({
            userId,
            feedbackId: args.feedbackId,
            commentId: comment.id,
            type: NotificationType.MENTION,
          })),
        });
        mentionsSent = created.count;
      }

      const recipientIds = await getFeedbackRecipientIds(tx, {
        feedbackId: args.feedbackId,
        authorId: feedback.authorId,
        actorUserId: args.userId,
      });

      const commentRecipientIds = recipientIds.filter(
        (id) => !mentionIds.includes(id),
      );
      let recipientsSent = 0;
      if (commentRecipientIds.length > 0) {
        const created = await tx.notification.createMany({
          data: commentRecipientIds.map((userId) => ({
            userId,
            feedbackId: args.feedbackId,
            commentId: comment.id,
            type: NotificationType.NEW_COMMENT,
          })),
        });
        recipientsSent = created.count;
      }

      await applyGamificationEvent(tx, {
        userId: args.userId,
        pointsDelta: POINTS.comment,
        commentDelta: 1,
      });

      return {
        commentId: comment.id,
        notificationsSent: mentionsSent + recipientsSent,
      };
    },
  );

  return {
    commentId: result.commentId,
    notificationsSent: result.notificationsSent,
    isOfficial,
    feedbackTitle: feedback.title,
  };
}
