/**
 * MCP tool: `feedback_center_update_status` — admin-only feedback status transition
 * with full STATUS_CHANGE fan-out and an optional official admin note.
 *
 * Defers all business logic to `updateFeedbackStatusCore`, which is shared
 * with the web action at `app/admin/feedback/actions.ts:updateFeedbackStatus`.
 * The tool's responsibility is input validation, defense-in-depth role
 * re-check, error translation, and Markdown rendering.
 *
 * Security contract:
 *   - `userId` is taken **only** from `ctx.userId`. The `.strict()` Zod
 *     schema rejects any LLM-supplied `userId` field.
 *   - `requireScopes` (T8) already re-fetches `User.role` for the
 *     `feedback:admin` scope before this handler runs. This handler
 *     re-fetches the role a second time as **defense in depth** — guards
 *     against a role downgrade that lands between the auth resolution and
 *     this handler invocation.
 *   - Non-admins are hard-rejected with `admin_required` (NOT silently
 *     downgraded — this tool has no non-admin equivalent behavior).
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { computeLastActivityAt } from "@/lib/external/queries";
import type {
  ExternalComment,
  ExternalFeedbackDetail,
} from "@/lib/external/types";
import { updateFeedbackStatusCore } from "@/lib/feedback/status-core";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { STATUS_PRESENTATION, formatFeedbackCard } from "@/lib/mcp/formatters";
import { feedbackIdSchema } from "@/lib/validations/schemas";

export const name = "feedback_center_update_status";

export const description =
  "**[Admin only]** Move a feedback item to a new status (NEW, " +
  "UNDER_REVIEW, PLANNED, IN_PROGRESS, COMPLETED, FIXED, SHIPPED, " +
  "DECLINED, NOT_A_BUG). Notifies the author and watchers. Optional " +
  "`note` is posted as an official admin comment. Requires " +
  "`feedback:admin` scope AND ADMIN role on your Feedback Center account.";

const STATUS_VALUES = [
  "NEW",
  "UNDER_REVIEW",
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "FIXED",
  "SHIPPED",
  "DECLINED",
  "NOT_A_BUG",
] as const;

export const inputSchema = z
  .object({
    feedbackId: feedbackIdSchema,
    status: z.enum(STATUS_VALUES),
    note: z.string().min(0).max(2000).optional(),
  })
  .strict();

export type UpdateStatusInput = z.infer<typeof inputSchema>;

export interface UpdateStatusContext {
  userId: string;
  baseUrl: string;
}

export interface UpdateStatusStructured {
  feedback: ExternalFeedbackDetail;
  notificationsSent: number;
  officialCommentId?: string;
}

export type UpdateStatusResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: UpdateStatusStructured;
};

async function fetchAdminRole(userId: string): Promise<"USER" | "ADMIN"> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === "ADMIN" ? "ADMIN" : "USER";
}

async function fetchExternalFeedbackDetail(
  feedbackId: string,
): Promise<ExternalFeedbackDetail | null> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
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

  if (!feedback) return null;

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

  return {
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
}

export async function handler(
  rawInput: unknown,
  ctx: UpdateStatusContext,
): Promise<UpdateStatusResult> {
  const input = inputSchema.parse(rawInput);

  const role = await fetchAdminRole(ctx.userId);
  if (role !== "ADMIN") {
    throw new McpToolError(mcpError("admin_required"));
  }

  let coreResult;
  try {
    coreResult = await updateFeedbackStatusCore({
      adminUserId: ctx.userId,
      feedbackId: input.feedbackId,
      status: input.status,
      note: input.note,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "feedback_not_found") {
      throw new McpToolError(mcpError("not_found"));
    }
    throw err;
  }

  const detail = await fetchExternalFeedbackDetail(input.feedbackId);
  if (!detail) {
    throw new McpToolError(mcpError("not_found"));
  }

  const presentation = STATUS_PRESENTATION[input.status];
  const noteText = coreResult.officialCommentId
    ? " Note posted as official comment."
    : "";
  const noun =
    coreResult.notificationsSent === 1 ? "notification" : "notifications";
  const summary =
    `✅ Status updated to **${presentation.emoji} ${presentation.label}**. ` +
    `${coreResult.notificationsSent} ${noun} sent.${noteText}`;

  const card = formatFeedbackCard(detail, ctx.baseUrl);
  const text = `${summary}\n\n${card}`;

  const structured: UpdateStatusStructured = {
    feedback: detail,
    notificationsSent: coreResult.notificationsSent,
  };
  if (coreResult.officialCommentId) {
    structured.officialCommentId = coreResult.officialCommentId;
  }

  return {
    content: [{ type: "text", text }],
    structuredContent: structured,
  };
}

export const definition = {
  name,
  description,
  inputSchema,
  handler,
} as const;
