import { z } from "zod";

export const FEEDBACK_TYPES = [
  "BUG",
  "FEATURE",
  "IMPROVEMENT",
  "SUCCESS",
  "OTHER",
] as const;

export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const feedbackTypeSchema = z.enum(FEEDBACK_TYPES);
