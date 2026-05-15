import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { buildFeedbackWhere, toExternalFeedback } from "@/lib/external/queries";
import type { ExternalFeedbackItem } from "@/lib/external/types";
import { formatFeedbackList } from "@/lib/mcp/formatters";

/**
 * feedback_center_search_feedback — read tool, scope feedback:read.
 *
 * Auth/scope is enforced at the route layer (T24). The handler trusts
 * `ctx.userId` and does NOT re-check.
 *
 * PII contract: structuredContent.items is shaped exactly as
 * ExternalFeedbackItem — never email, never internal user ids.
 */

export const SEARCH_FEEDBACK_TOOL_NAME = "feedback_center_search_feedback" as const;

export const description =
  "Search and filter feedback items across all platforms in Feedback Center. " +
  "Returns a list with title, status, type, vote score, and platform. " +
  "Use this when the user asks about open bugs, popular feature requests, " +
  "recent activity, or feedback in a specific platform/product. " +
  "For full details on a single item including comments, follow up with " +
  "`feedback_center_get_feedback`.";

export const inputSchema = z.object({
  platform: z
    .string()
    .optional()
    .describe("Platform slug to filter by (e.g. 'origination')."),
  type: z
    .enum(["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"])
    .optional()
    .describe("Filter by feedback type."),
  status: z
    .enum([
      "NEW",
      "UNDER_REVIEW",
      "PLANNED",
      "IN_PROGRESS",
      "COMPLETED",
      "DECLINED",
      "FIXED",
      "SHIPPED",
      "NOT_A_BUG",
    ])
    .optional()
    .describe("Filter by feedback status."),
  search: z
    .string()
    .min(2)
    .max(200)
    .optional()
    .describe("Case-insensitive substring search across title and description."),
  since: z
    .string()
    .datetime()
    .optional()
    .describe(
      "ISO 8601 timestamp. Returns feedback updated, commented, or voted on since this date.",
    ),
  voteMin: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Minimum vote score (inclusive). Use to surface popular items."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .default(10)
    .describe("Maximum items to return (1-50)."),
  offset: z
    .number()
    .int()
    .min(0)
    .default(0)
    .describe("Items to skip — use with limit for pagination."),
  sort: z
    .enum(["votes", "newest", "lastActivity"])
    .default("lastActivity")
    .describe(
      "Order: 'votes' (highest first), 'newest' (most recent createdAt), or 'lastActivity' (most recent updatedAt).",
    ),
});

export type SearchFeedbackInput = z.infer<typeof inputSchema>;

export type ToolContext = {
  userId: string;
  baseUrl: string;
};

export type ToolOutput = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: {
    items: ExternalFeedbackItem[];
    total: number;
    hasMore: boolean;
  };
};

const orderByForSort = (
  sort: SearchFeedbackInput["sort"],
):
  | Prisma.FeedbackOrderByWithRelationInput
  | Prisma.FeedbackOrderByWithRelationInput[] => {
  switch (sort) {
    case "votes":
      return [{ voteScore: "desc" }, { createdAt: "desc" }];
    case "newest":
      return { createdAt: "desc" };
    case "lastActivity":
    default:
      // updatedAt is an acceptable proxy for last-activity in list responses;
      // computing max(updatedAt, latestComment, latestVote) per row is too
      // costly here. Single-item detail (T12) can do the precise computation.
      return { updatedAt: "desc" };
  }
};

export async function handler(
  input: SearchFeedbackInput,
  ctx: ToolContext,
): Promise<ToolOutput> {
  const where = buildFeedbackWhere({
    platform: input.platform,
    type: input.type,
    status: input.status,
    since: input.since,
    search: input.search,
  });

  if (input.voteMin !== undefined) {
    const existingAnd = Array.isArray(where.AND)
      ? where.AND
      : where.AND
        ? [where.AND]
        : [];
    where.AND = [...existingAnd, { voteScore: { gte: input.voteMin } }];
  }

  const orderBy = orderByForSort(input.sort);

  const [feedbackItems, total] = await Promise.all([
    prisma.feedback.findMany({
      where,
      include: {
        platform: { select: { name: true, slug: true } },
        author: { select: { name: true } }, // NO email — strips PII
        feedbackLabels: { include: { label: { select: { name: true } } } },
        comments: {
          select: { createdAt: true },
          orderBy: { createdAt: "desc" },
        },
        votes: {
          select: { createdAt: true },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy,
      take: input.limit,
      skip: input.offset,
    }),
    prisma.feedback.count({ where }),
  ]);

  const items: ExternalFeedbackItem[] = feedbackItems.map(toExternalFeedback);

  const text = formatFeedbackList(items, ctx.baseUrl, {
    showPlatform: !input.platform,
    total,
  });

  const hasMore = input.offset + items.length < total;

  return {
    content: [{ type: "text", text }],
    structuredContent: { items, total, hasMore },
  };
}

export const definition = {
  name: SEARCH_FEEDBACK_TOOL_NAME,
  description,
  inputSchema,
  handler,
} as const;
