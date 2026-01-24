import { z } from "zod";

// Shared string atoms
export const feedbackIdSchema = z.string().min(1);
export const platformSlugSchema = z.string().min(1);
export const titleSchema = z.string().min(1);
export const descriptionSchema = z.string().min(1);

// Common bodies
export const llmTitleDescriptionBodySchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
});

export const llmDuplicatesBodySchema = z.object({
  platformSlug: platformSlugSchema,
  title: titleSchema,
  description: descriptionSchema,
});

export const commentContentSchema = z.string().min(1).max(4000);

