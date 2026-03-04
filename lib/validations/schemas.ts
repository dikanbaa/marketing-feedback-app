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

// Roadmap validation schemas
export const createReleaseSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional().nullable(),
  targetDate: z.string().datetime().optional().nullable(),
  platformId: z.string(),
});

export const updateReleaseSchema = z.object({
  releaseId: z.string(),
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional().nullable(),
  targetDate: z.string().datetime().optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

export const addFeedbackItemSchema = z.object({
  roadmapReleaseId: z.string(),
  feedbackId: z.string(),
});

export const addCustomItemSchema = z.object({
  roadmapReleaseId: z.string(),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
});

export const addGithubIssueItemSchema = z.object({
  roadmapReleaseId: z.string(),
  githubIssueUrl: z.string().url(),
  githubIssueNumber: z.number().int().positive(),
  title: z.string().min(1).max(200),
});

export const reorderItemsSchema = z.object({
  roadmapReleaseId: z.string(),
  itemIds: z.array(z.string()),
});

export const reorderReleasesSchema = z.object({
  platformId: z.string(),
  releaseIds: z.array(z.string()),
});

export const toggleItemVisibilitySchema = z.object({
  itemId: z.string(),
});

export const reopenRequestReasonSchema = z.string().min(1).max(2000);

export const createReopenRequestSchema = z.object({
  reason: reopenRequestReasonSchema,
});

export const reviewReopenRequestSchema = z.object({
  action: z.enum(["approve", "reject"]),
});
