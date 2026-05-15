"use server";

import { z } from "zod";

import { createServerAction } from "@/lib/actions/create-server-action";
import { addCommentCore } from "@/lib/feedback/comment-core";
import { parseMentionIds, processScreenshots } from "@/lib/feedback/uploads";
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
    const screenshots = await processScreenshots(formData);

    try {
      await addCommentCore({
        userId: session.user.id,
        callerRole: session.user.role,
        feedbackId: input.feedbackId,
        content: input.content,
        isOfficial: input.isOfficial,
        mentionIds: input.mentionIds,
        screenshots,
      });
    } catch (err) {
      if (err instanceof Error && err.message === "feedback_not_found") {
        return {
          redirectTo: `/feedback/${input.feedbackId}?error=comment_invalid`,
        };
      }
      throw err;
    }

    return {
      revalidatePaths: [`/feedback/${input.feedbackId}`, "/leaderboard"],
      redirectTo: `/feedback/${input.feedbackId}`,
    };
  },
});
