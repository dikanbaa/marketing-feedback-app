import { z } from "zod";

import { prisma } from "@/lib/db";
import { computeLastActivityAt } from "@/lib/external/queries";
import type {
  ExternalComment,
  ExternalFeedbackDetail,
} from "@/lib/external/types";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { formatFeedbackCard } from "@/lib/mcp/formatters";
import { feedbackIdSchema } from "@/lib/validations/schemas";

export const name = "feedback_center_get_feedback";

export const description =
  "Fetch full details for a single feedback item by id, including all " +
  "comments, vote count, status, type, platform, and any reopen-request " +
  "history. Use after `feedback_center_search_feedback` finds a candidate, or when " +
  "the user references a specific feedback id or URL.";

export const inputSchema = z.object({ feedbackId: feedbackIdSchema });

export type GetFeedbackInput = z.infer<typeof inputSchema>;

export type ToolHandlerContext = {
  baseUrl: string;
};

export type ToolHandlerResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: ExternalFeedbackDetail;
};

export async function handler(
  input: GetFeedbackInput,
  ctx: ToolHandlerContext,
): Promise<ToolHandlerResult> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: input.feedbackId },
    select: {
      id: true,
      title: true,
      description: true,
      type: true,
      status: true,
      voteScore: true,
      duplicateOfId: true,
      createdAt: true,
      updatedAt: true,
      platform: { select: { slug: true, name: true } },
      author: { select: { name: true } },
      feedbackLabels: {
        select: { label: { select: { name: true } } },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        take: 50,
        select: {
          id: true,
          content: true,
          isOfficial: true,
          createdAt: true,
          user: { select: { name: true } },
        },
      },
      _count: { select: { comments: true, votes: true } },
    },
  });

  if (!feedback) {
    throw new McpToolError(mcpError("not_found"));
  }

  const comments: ExternalComment[] = feedback.comments.map((c) => ({
    id: c.id,
    content: c.content,
    authorName: c.user.name ?? "Anonymous",
    isOfficial: c.isOfficial,
    createdAt: c.createdAt.toISOString(),
  }));

  const lastActivityAt = computeLastActivityAt({
    updatedAt: feedback.updatedAt,
    comments: feedback.comments.map((c) => ({ createdAt: c.createdAt })),
  });

  const item: ExternalFeedbackDetail = {
    id: feedback.id,
    title: feedback.title,
    description: feedback.description,
    type: feedback.type,
    status: feedback.status,
    voteScore: feedback.voteScore,
    platformSlug: feedback.platform.slug,
    platformName: feedback.platform.name,
    authorName: feedback.author.name ?? "Anonymous",
    labels: feedback.feedbackLabels.map((fl) => fl.label.name),
    commentCount: feedback._count.comments,
    voteCount: feedback._count.votes,
    duplicateOfId: feedback.duplicateOfId,
    createdAt: feedback.createdAt.toISOString(),
    updatedAt: feedback.updatedAt.toISOString(),
    lastActivityAt: lastActivityAt.toISOString(),
    comments,
  };

  const text = formatFeedbackCard(item, ctx.baseUrl);

  return {
    content: [{ type: "text", text }],
    structuredContent: item,
  };
}

export const definition = {
  name,
  description,
  inputSchema,
  handler,
} as const;
