import { z } from "zod";

export const EXPORT_FEEDBACK_TYPES = [
  "BUG",
  "FEATURE",
  "IMPROVEMENT",
  "SUCCESS",
  "OTHER",
] as const;

export type FeedbackType = (typeof EXPORT_FEEDBACK_TYPES)[number];

export const EXPORT_FEEDBACK_STATUSES = [
  "NEW",
  "UNDER_REVIEW",
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
  "NOT_A_BUG",
] as const;

export type FeedbackStatus = (typeof EXPORT_FEEDBACK_STATUSES)[number];

export interface ExportFilters {
  platformIds: string[];
  types: FeedbackType[];
  statuses: FeedbackStatus[];
  dateFrom: string | null;
  dateTo: string | null;
  search: string;
  labels: string[];
}

export interface ExportMetadata {
  generatedAt: string;
  platformNames: string[];
  filterDescription: string;
  totalCount: number;
  limitHit: boolean;
}

export interface ExportComment {
  content: string;
  authorName: string;
  isOfficial: boolean;
  createdAt: string;
}

export interface FeedbackExportItem {
  id: string;
  title: string;
  description: string;
  type: FeedbackType;
  status: FeedbackStatus;
  voteScore: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  authorName: string;
  platformName: string;
  labels: string[];
  comments: ExportComment[];
}

export const exportFiltersSchema = z.object({
  platformIds: z.array(z.string().min(1)),
  types: z.array(z.enum(EXPORT_FEEDBACK_TYPES)),
  statuses: z.array(z.enum(EXPORT_FEEDBACK_STATUSES)),
  dateFrom: z.string().nullable(),
  dateTo: z.string().nullable(),
  search: z.string(),
  labels: z.array(z.string()),
});

export type ExportFiltersType = z.infer<typeof exportFiltersSchema>;
