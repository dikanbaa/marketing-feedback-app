import { z } from "zod";

import { FEEDBACK_TYPES, feedbackTypeSchema, type FeedbackType } from "@/lib/feedback/types";
export const feedbackIdSchema = z.string().min(1);
export const platformIdSchema = z.string().min(1);
export const platformSlugSchema = z.string().min(1);
export const titleSchema = z.string().min(1);
export const descriptionSchema = z.string().min(1);
export { FEEDBACK_TYPES, feedbackTypeSchema };
export type { FeedbackType };
export const llmTitleDescriptionBodySchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  type: feedbackTypeSchema.optional(),
});

export const llmDuplicatesBodySchema = z.object({
  platformSlug: platformSlugSchema,
  title: titleSchema,
  description: descriptionSchema,
});

export const commentContentSchema = z.string().min(1).max(4000);
export const mentionIdsSchema = z.array(z.string().min(1)).max(20);

