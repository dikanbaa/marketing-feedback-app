/**
 * MCP tools: `feedback_center_watch` and `feedback_center_unwatch` — subscribe / unsubscribe the
 * authenticated PAT holder to updates on a feedback item.
 *
 * Both tools are **idempotent** by design:
 *
 *   - `feedback_center_watch` issues an upsert on `(userId, feedbackId)`. If a watcher
 *     row already exists, the upsert is a no-op; the handler returns a
 *     friendly "already watching" message instead of an error. This matches
 *     the spec ("safe to call when already watching").
 *
 *   - `feedback_center_unwatch` issues a `deleteMany` filtered on the same composite
 *     key. `deleteMany` returns `{ count }` and never throws when zero rows
 *     match, so the handler returns a "not currently watching" message
 *     instead of an error. This matches the spec ("safe to call when not
 *     watching").
 *
 * Security contract:
 *   - `userId` is taken **only** from `ctx.userId` (the authenticated PAT).
 *     The Zod input schema is `.strict()` so any LLM-supplied `userId` field
 *     is rejected before the handler runs.
 *   - The feedback id is verified to exist before attempting to write so
 *     callers get a clean `not_found` error instead of a silent no-op.
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { feedbackIdSchema } from "@/lib/validations/schemas";

/** Per-call context supplied by the route handler. */
export interface WatchToolContext {
  /** Authenticated user id from the PAT — never trust input. */
  userId: string;
}

/** Shared input schema. `.strict()` rejects unknown keys (e.g. injected `userId`). */
export const inputSchema = z
  .object({ feedbackId: feedbackIdSchema })
  .strict();

export type WatchInput = z.infer<typeof inputSchema>;

/** Structured payload returned alongside the rendered Markdown. */
export interface WatchStructured {
  feedbackId: string;
  watching: true;
  isNew: boolean;
}

export interface UnwatchStructured {
  feedbackId: string;
  watching: false;
  wasWatching: boolean;
}

export type ToolResult<T> = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: T;
};

/**
 * Look up the title for a feedback id, throwing `not_found` if missing.
 * Returning the title lets us render a friendly Markdown message that
 * names the feedback the user is watching/unwatching.
 */
async function loadFeedbackTitle(feedbackId: string): Promise<string> {
  const fb = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { title: true },
  });
  if (!fb) {
    throw new McpToolError(mcpError("not_found"));
  }
  return fb.title;
}

// ---------------------------------------------------------------------------
// feedback_center_watch
// ---------------------------------------------------------------------------

export const watchName = "feedback_center_watch";

export const watchDescription =
  "Subscribe to updates on a feedback item — you'll get notifications when " +
  "its status changes or new comments are posted. Idempotent: safe to call " +
  "when already watching (returns informative message).";

export async function watchHandler(
  rawInput: unknown,
  ctx: WatchToolContext,
): Promise<ToolResult<WatchStructured>> {
  const { feedbackId } = inputSchema.parse(rawInput);
  const { userId } = ctx;

  const title = await loadFeedbackTitle(feedbackId);

  // Two-step: pre-check existence, then upsert. The pre-check gives a
  // deterministic `isNew` regardless of clock granularity, and the upsert
  // still guarantees row existence under concurrent writers (the unique
  // constraint on (userId, feedbackId) absorbs any race — at worst the
  // loser reports `isNew: true` for a row another caller created milliseconds
  // earlier, which is cosmetic only and never produces a duplicate row).
  const existing = await prisma.feedbackWatcher.findUnique({
    where: { userId_feedbackId: { userId, feedbackId } },
    select: { id: true },
  });
  const isNew = !existing;
  if (isNew) {
    await prisma.feedbackWatcher.upsert({
      where: { userId_feedbackId: { userId, feedbackId } },
      create: { userId, feedbackId },
      update: {},
      select: { id: true },
    });
  }

  const text = isNew
    ? `🔔 Watching **${title}**.`
    : `🔔 Already watching **${title}**.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: { feedbackId, watching: true, isNew },
  };
}

/** Convenience bundle so the route handler can register the tool uniformly. */
export const watch = {
  name: watchName,
  description: watchDescription,
  inputSchema,
  handler: watchHandler,
} as const;

// ---------------------------------------------------------------------------
// feedback_center_unwatch
// ---------------------------------------------------------------------------

export const unwatchName = "feedback_center_unwatch";

export const unwatchDescription =
  "Stop receiving updates on a feedback item. Idempotent: safe to call when " +
  "not watching.";

export async function unwatchHandler(
  rawInput: unknown,
  ctx: WatchToolContext,
): Promise<ToolResult<UnwatchStructured>> {
  const { feedbackId } = inputSchema.parse(rawInput);
  const { userId } = ctx;

  const title = await loadFeedbackTitle(feedbackId);

  // `deleteMany` is idempotent: it returns `{ count: 0 }` when no row matches
  // instead of throwing. We use `count` to differentiate "stopped watching"
  // from "wasn't watching" purely for the rendered message.
  const { count } = await prisma.feedbackWatcher.deleteMany({
    where: { userId, feedbackId },
  });
  const wasWatching = count > 0;

  const text = wasWatching
    ? `🔕 Stopped watching **${title}**.`
    : `🔕 Not currently watching **${title}**.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: { feedbackId, watching: false, wasWatching },
  };
}

export const unwatch = {
  name: unwatchName,
  description: unwatchDescription,
  inputSchema,
  handler: unwatchHandler,
} as const;
