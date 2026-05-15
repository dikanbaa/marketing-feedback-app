/**
 * MCP tool: `feedback_center_comment` — post a comment on a feedback item, with
 * optional `@mentions` and an optional admin-only `isOfficial` marker.
 *
 * Security contract:
 *   - `userId` is taken **only** from `ctx.userId`. The Zod schema is
 *     `.strict()`, so any LLM-supplied `userId` field is rejected.
 *   - The caller's live role is re-fetched from the DB on every call
 *     (mirrors `lib/mcp/auth.ts:182-189`). The token's role is NEVER trusted.
 *   - `isOfficial` is **silently downgraded** to `false` for non-admins,
 *     matching the long-standing web-UI behavior. We do NOT throw — that
 *     would break parity with `app/actions/comment.ts`.
 *
 * Mention resolution:
 *   - The MCP tool accepts `mentionUsernames` (the human-readable handle the
 *     LLM is likely to know) and resolves them to `User.id` server-side.
 *   - Lookup matches `User.name` or `User.email` (case-sensitive `IN` query),
 *     deduped, capped at 20.
 *   - Unknown usernames are **silently dropped** — we never leak which
 *     accounts exist via error messages.
 *
 * Screenshots are NOT accepted — that's a web-UI-only feature.
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { addCommentCore } from "@/lib/feedback/comment-core";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import {
  commentContentSchema,
  feedbackIdSchema,
} from "@/lib/validations/schemas";

export const name = "feedback_center_comment";

export const description =
  "Add a comment to a feedback item, optionally with @mentions. Notifies " +
  "the feedback author, watchers, and any mentioned users. Comments cannot " +
  "be longer than 4000 characters. Mentions cap at 20 per comment. Pass " +
  "`isOfficial: true` only as an admin — silently downgraded for " +
  "non-admins (matches the web UI).";

export const inputSchema = z
  .object({
    feedbackId: feedbackIdSchema,
    content: commentContentSchema,
    mentionUsernames: z.array(z.string().min(1)).max(20).optional(),
    isOfficial: z.boolean().optional(),
  })
  .strict();

export type CommentInput = z.infer<typeof inputSchema>;

export interface CommentToolContext {
  userId: string;
}

export interface CommentStructured {
  commentId: string;
  feedbackId: string;
  notificationsSent: number;
  isOfficial: boolean;
}

export type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: CommentStructured;
};

async function resolveMentionIds(
  usernames: string[],
  selfUserId: string,
): Promise<string[]> {
  const unique = Array.from(new Set(usernames.map((u) => u.trim()).filter(Boolean)));
  if (unique.length === 0) return [];

  const matches = await prisma.user.findMany({
    where: { OR: [{ name: { in: unique } }, { email: { in: unique } }] },
    select: { id: true },
  });

  return Array.from(new Set(matches.map((m) => m.id))).filter(
    (id) => id !== selfUserId,
  );
}

async function resolveCallerRole(userId: string): Promise<"USER" | "ADMIN"> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === "ADMIN" ? "ADMIN" : "USER";
}

export async function handler(
  rawInput: unknown,
  ctx: CommentToolContext,
): Promise<ToolResult> {
  const input = inputSchema.parse(rawInput);
  const { userId } = ctx;

  const callerRole = await resolveCallerRole(userId);

  const mentionIds = input.mentionUsernames
    ? await resolveMentionIds(input.mentionUsernames, userId)
    : [];

  let result;
  try {
    result = await addCommentCore({
      userId,
      callerRole,
      feedbackId: input.feedbackId,
      content: input.content,
      isOfficial: input.isOfficial,
      mentionIds,
    });
  } catch (err) {
    if (err instanceof Error && err.message === "feedback_not_found") {
      throw new McpToolError(mcpError("not_found"));
    }
    throw err;
  }

  const text =
    `💬 Comment added on **${result.feedbackTitle}**. ` +
    `${result.notificationsSent} notification${result.notificationsSent === 1 ? "" : "s"} sent.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      commentId: result.commentId,
      feedbackId: input.feedbackId,
      notificationsSent: result.notificationsSent,
      isOfficial: result.isOfficial,
    },
  };
}

export const comment = {
  name,
  description,
  inputSchema,
  handler,
} as const;
