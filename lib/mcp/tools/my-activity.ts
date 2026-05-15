/**
 * MCP tool: `feedback_center_get_my_activity` — surface the calling user's footprint
 * in Feedback Center: feedback they authored, voted on, are watching, or commented on,
 * plus their gamification stats and badges.
 *
 * Security contract:
 *   - `userId` is taken **only** from `ctx.userId` (the authenticated PAT).
 *     The Zod input schema is `.strict()` so any LLM-supplied `userId` field
 *     is rejected before the handler runs. This is a defense-in-depth
 *     guarantee: no caller can ever observe another user's activity through
 *     this tool.
 *   - Returned items go through `toExternalFeedback` which already strips
 *     emails and reduces authors to display names. We never pass through
 *     raw Prisma rows.
 *
 * Behaviour:
 *   - `kind` = `"all"` (default) splits the budget evenly across the four
 *     activity kinds (`Math.ceil(limit / 4)` per kind) and runs them in
 *     parallel.
 *   - `kind` = a single value pulls just that slice with the full `limit`.
 *   - Empty state returns the friendly Markdown produced by `formatMyActivity`
 *     — never throws.
 *
 * Pure-ish: depends on `prisma` from `@/lib/db` and the formatter module.
 */
import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { toExternalFeedback } from "@/lib/external/queries";
import type { ExternalFeedbackItem } from "@/lib/external/types";
import { formatMyActivity } from "@/lib/mcp/formatters";

/** Public name used in `tools/list` and `tools/call`. */
export const TOOL_NAME = "feedback_center_get_my_activity";

/** Public description shown to LLM clients. */
export const TOOL_DESCRIPTION =
  "Show feedback the calling user has authored, voted on, watched, or commented on, with totals and recent items. Use when the user asks 'what have I submitted', 'what am I watching', 'what did I vote on', or 'what's my Feedback Center stats'.";

/**
 * Input schema. `.strict()` rejects unknown keys so an LLM that tries to
 * sneak `userId: "..."` into the call gets a validation error instead of a
 * silent override.
 */
export const inputSchema = z
  .object({
    kind: z
      .enum(["authored", "voted", "watching", "commented", "all"])
      .default("all"),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .strict();

export type MyActivityInput = z.input<typeof inputSchema>;
export type MyActivityParsed = z.output<typeof inputSchema>;

/** Per-call context supplied by the route handler. */
export interface MyActivityContext {
  /** Authenticated user id from the PAT — never trust input. */
  userId: string;
  /** Site origin used to render absolute feedback links. */
  baseUrl: string;
}

/**
 * The shape that `formatMyActivity` consumes. Re-exported so the route
 * handler / tests can return / inspect it directly.
 */
export interface MyActivityResult {
  stats: { points: number; rank?: number } | null;
  badges: Array<{ key: string; earnedAt: string }>;
  authored: ExternalFeedbackItem[];
  voted: ExternalFeedbackItem[];
  watching: ExternalFeedbackItem[];
  commented: ExternalFeedbackItem[];
}

/**
 * The Prisma `include` shape that yields enough rows for
 * `toExternalFeedback` to produce a valid `ExternalFeedbackItem`. A single
 * source of truth so every branch returns the same projected fields.
 */
const FEEDBACK_INCLUDE = {
  platform: { select: { name: true, slug: true } },
  author: { select: { name: true } }, // no email
  feedbackLabels: { include: { label: { select: { name: true } } } },
  comments: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
  votes: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
} as const satisfies Prisma.FeedbackInclude;

const RECENT_ORDER = { updatedAt: "desc" } as const;

async function fetchAuthored(
  userId: string,
  take: number,
): Promise<ExternalFeedbackItem[]> {
  const rows = await prisma.feedback.findMany({
    where: { authorId: userId },
    include: FEEDBACK_INCLUDE,
    orderBy: RECENT_ORDER,
    take,
  });
  return rows.map((r) => toExternalFeedback(r as unknown as Record<string, unknown>));
}

async function fetchVoted(
  userId: string,
  take: number,
): Promise<ExternalFeedbackItem[]> {
  const rows = await prisma.vote.findMany({
    where: { userId, value: 1 },
    include: { feedback: { include: FEEDBACK_INCLUDE } },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows
    .map((row) => row.feedback)
    .filter((fb): fb is NonNullable<typeof fb> => fb !== null && fb !== undefined)
    .map((fb) => toExternalFeedback(fb as unknown as Record<string, unknown>));
}

async function fetchWatching(
  userId: string,
  take: number,
): Promise<ExternalFeedbackItem[]> {
  const rows = await prisma.feedbackWatcher.findMany({
    where: { userId },
    include: { feedback: { include: FEEDBACK_INCLUDE } },
    orderBy: { createdAt: "desc" },
    take,
  });
  return rows
    .map((row) => row.feedback)
    .filter((fb): fb is NonNullable<typeof fb> => fb !== null && fb !== undefined)
    .map((fb) => toExternalFeedback(fb as unknown as Record<string, unknown>));
}

async function fetchCommented(
  userId: string,
  take: number,
): Promise<ExternalFeedbackItem[]> {
  // distinct feedback ids the user has commented on, newest first
  const distinct = await prisma.comment.findMany({
    where: { userId },
    select: { feedbackId: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    distinct: ["feedbackId"],
    take,
  });
  if (distinct.length === 0) return [];
  const ids = distinct.map((c) => c.feedbackId);
  const rows = await prisma.feedback.findMany({
    where: { id: { in: ids } },
    include: FEEDBACK_INCLUDE,
  });
  // preserve "most recently commented" order (findMany loses it)
  const byId = new Map<string, (typeof rows)[number]>();
  for (const fb of rows) byId.set(fb.id, fb);
  const ordered: ExternalFeedbackItem[] = [];
  for (const id of ids) {
    const fb = byId.get(id);
    if (fb) ordered.push(toExternalFeedback(fb as unknown as Record<string, unknown>));
  }
  return ordered;
}

async function fetchStats(
  userId: string,
): Promise<{ points: number; rank?: number } | null> {
  const stats = await prisma.userStats.findUnique({ where: { userId } });
  if (!stats) return null;
  // rank = 1 + count of users with strictly more points than this user.
  const ahead = await prisma.userStats.count({
    where: { totalPoints: { gt: stats.totalPoints } },
  });
  return { points: stats.totalPoints, rank: ahead + 1 };
}

async function fetchBadges(
  userId: string,
): Promise<Array<{ key: string; earnedAt: string }>> {
  const rows = await prisma.userBadge.findMany({
    where: { userId },
    orderBy: { earnedAt: "desc" },
    select: { badgeKey: true, earnedAt: true },
  });
  return rows.map((r) => ({
    key: r.badgeKey,
    earnedAt: r.earnedAt.toISOString(),
  }));
}

/**
 * Run the tool. Pure data — the caller is responsible for wrapping the
 * result in the MCP `content[]` / `structuredContent` envelope (the
 * convenience wrapper below does that).
 */
export async function getMyActivityData(
  parsed: MyActivityParsed,
  ctx: MyActivityContext,
): Promise<MyActivityResult> {
  const { userId } = ctx;
  const { kind, limit } = parsed;

  // Stats and badges always fetched — they're the headline of the response.
  const statsP = fetchStats(userId);
  const badgesP = fetchBadges(userId);

  let authoredP: Promise<ExternalFeedbackItem[]> = Promise.resolve([]);
  let votedP: Promise<ExternalFeedbackItem[]> = Promise.resolve([]);
  let watchingP: Promise<ExternalFeedbackItem[]> = Promise.resolve([]);
  let commentedP: Promise<ExternalFeedbackItem[]> = Promise.resolve([]);

  if (kind === "all") {
    // Split the limit across all four kinds, ceiling so small limits still
    // return at least one item per kind. limit=10 -> 3 each, limit=4 -> 1
    // each, limit=1 -> 1 each (still bounded by their own data).
    const perKind = Math.max(1, Math.ceil(limit / 4));
    authoredP = fetchAuthored(userId, perKind);
    votedP = fetchVoted(userId, perKind);
    watchingP = fetchWatching(userId, perKind);
    commentedP = fetchCommented(userId, perKind);
  } else if (kind === "authored") {
    authoredP = fetchAuthored(userId, limit);
  } else if (kind === "voted") {
    votedP = fetchVoted(userId, limit);
  } else if (kind === "watching") {
    watchingP = fetchWatching(userId, limit);
  } else if (kind === "commented") {
    commentedP = fetchCommented(userId, limit);
  }

  const [stats, badges, authored, voted, watching, commented] =
    await Promise.all([statsP, badgesP, authoredP, votedP, watchingP, commentedP]);

  return { stats, badges, authored, voted, watching, commented };
}

/**
 * Tool handler — produces the full MCP tool-call response object.
 *
 * Always returns a successful response; empty activity is rendered as
 * friendly Markdown by the formatter (per the planning spec — "Do NOT
 * throw on empty state").
 */
export async function handleMyActivity(
  rawInput: unknown,
  ctx: MyActivityContext,
): Promise<{
  content: Array<{ type: "text"; text: string }>;
  structuredContent: MyActivityResult;
}> {
  const parsed = inputSchema.parse(rawInput);
  const data = await getMyActivityData(parsed, ctx);
  const text = formatMyActivity(data, ctx.baseUrl);
  return {
    content: [{ type: "text", text }],
    structuredContent: data,
  };
}
