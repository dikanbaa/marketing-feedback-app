"use server";

import { z } from "zod";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";
import { parseMentionIds, processScreenshots } from "@/lib/feedback/uploads";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";
import { commentContentSchema, feedbackIdSchema, mentionIdsSchema } from "@/lib/validations/schemas";

function parseCommentFormData(formData: FormData) {
  return {
    feedbackId: String(formData.get("feedbackId") ?? ""),
    content: String(formData.get("content") ?? ""),
    isOfficial: formData.get("isOfficial") === "on",
    mentionIds: parseMentionIds(formData.get("mentions")),
  };
}

const commentSchema = z.object({
  feedbackId: feedbackIdSchema,
  content: commentContentSchema,
  isOfficial: z.boolean().optional(),
  mentionIds: mentionIdsSchema.optional(),
});

export const addComment = createServerAction({
  auth: "session",
  schema: commentSchema,
  parse: (formData: FormData) => parseCommentFormData(formData),
  onInvalidRedirect: (formData: FormData) =>
    `/feedback/${String(formData.get("feedbackId") ?? "")}?error=comment_invalid`,
  handler: async ({ session, input }, formData: FormData) => {
    const isOfficial = input.isOfficial === true && session.user.role === "ADMIN";
    const screenshots = await processScreenshots(formData);

    const feedback = await prisma.feedback.findUnique({
      where: { id: input.feedbackId },
      select: { authorId: true },
    });
    if (!feedback) {
      return {
        redirectTo: `/feedback/${input.feedbackId}?error=comment_invalid`,
      };
    }

    const mentionIds = Array.from(
      new Set((input.mentionIds ?? []).map((id) => String(id)).filter(Boolean))
    ).filter((id) => id !== session.user.id);

    await prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: {
          feedbackId: input.feedbackId,
          content: input.content,
          isOfficial,
          userId: session.user.id,
        },
        select: { id: true },
      });

      if (screenshots.length > 0) {
        await tx.screenshot.createMany({
          data: screenshots.map((screenshot) => ({
            ...screenshot,
            feedbackId: input.feedbackId,
            commentId: comment.id,
          })),
        });
      }

      if (mentionIds.length > 0) {
        await tx.notification.createMany({
          data: mentionIds.map((userId) => ({
            userId,
            feedbackId: input.feedbackId,
            commentId: comment.id,
            type: NotificationType.MENTION,
          })),
        });
      }

      const recipientIds = await getFeedbackRecipientIds(tx, {
        feedbackId: input.feedbackId,
        authorId: feedback.authorId,
        actorUserId: session.user.id,
      });

      const commentRecipientIds = recipientIds.filter((id) => !mentionIds.includes(id));
      if (commentRecipientIds.length > 0) {
        await tx.notification.createMany({
          data: commentRecipientIds.map((userId) => ({
            userId,
            feedbackId: input.feedbackId,
            commentId: comment.id,
            type: NotificationType.NEW_COMMENT,
          })),
        });
      }

      await applyGamificationEvent(tx, {
        userId: session.user.id,
        pointsDelta: POINTS.comment,
        commentDelta: 1,
      });
    });

    return {
      revalidatePaths: [`/feedback/${input.feedbackId}`, "/leaderboard"],
      redirectTo: `/feedback/${input.feedbackId}`,
    };
  },
});

