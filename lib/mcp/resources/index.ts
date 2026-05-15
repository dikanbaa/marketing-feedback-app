/**
 * MCP resources catalogue.
 *
 * Resources are read-only, citable artefacts an MCP client can request by
 * URI. Unlike tools, they require no arguments beyond what is encoded in
 * the URI itself. Feedback Center exposes three:
 *
 *   - `pulse://feedback/{id}`    Single feedback item as a Markdown card.
 *   - `pulse://platforms/{slug}` Platform overview + 5 most recent items.
 *   - `pulse://me`               Calling user's profile + activity summary.
 *
 * Security contract:
 *   - Resources are read-only; none mutate state.
 *   - All require the `feedback:read` scope. Scope enforcement happens at
 *     the route layer (T24); definitions here just declare the requirement.
 *   - PII contract is identical to the tools: no email addresses, no
 *     internal-only fields outside the `External*` shapes.
 *   - `pulse://me` reads `userId` exclusively from `ctx.userId` (the PAT
 *     identity). The URI carries no user variable so an LLM cannot inject
 *     another user's id.
 *
 * `getAllResources()` returns the canonical list. T24's route handler
 * iterates that list and calls `McpServer.registerResource` for each
 * entry, supplying the SDK adapter wiring.
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import {
  computeLastActivityAt,
  toExternalFeedback,
} from "@/lib/external/queries";
import type {
  ExternalComment,
  ExternalFeedbackDetail,
  ExternalFeedbackItem,
} from "@/lib/external/types";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import {
  formatFeedbackCard,
  formatFeedbackList,
  PLATFORM_STATUS_PRESENTATION,
  formatRelativeTime,
} from "@/lib/mcp/formatters";
import type { Scope } from "@/lib/mcp/scopes";
import {
  feedbackIdSchema,
  platformSlugSchema,
} from "@/lib/validations/schemas";

export type ResourceContent = {
  uri: string;
  mimeType: "text/markdown";
  text: string;
};

export type ResourceContents = ResourceContent[];

export interface ResourceContext {
  baseUrl: string;
  userId: string;
}

export interface ResourceDefinition<P extends Record<string, string> = Record<string, string>> {
  name: string;
  description: string;
  uriTemplate: string;
  isTemplate: boolean;
  mimeType: "text/markdown";
  scope: Extract<Scope, "feedback:read">;
  paramsSchema?: z.ZodTypeAny;
  read: (params: P, ctx: ResourceContext) => Promise<ResourceContents>;
}

const markdownContent = (uri: string, text: string): ResourceContent => ({
  uri,
  mimeType: "text/markdown",
  text,
});

const trimSlashes = (s: string): string => s.replace(/\/+$/, "");

const platformStatusLabel = (status: string): string => {
  const p =
    PLATFORM_STATUS_PRESENTATION[
      status as keyof typeof PLATFORM_STATUS_PRESENTATION
    ] ?? { emoji: "•", label: status };
  return `${p.emoji} ${p.label}`;
};

const feedbackParamsSchema = z.object({ id: feedbackIdSchema });
type FeedbackParams = z.infer<typeof feedbackParamsSchema>;

async function loadFeedbackDetail(
  id: string,
): Promise<ExternalFeedbackDetail> {
  const feedback = await prisma.feedback.findUnique({
    where: { id },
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

const feedbackResource: ResourceDefinition<FeedbackParams> = {
  name: "feedback",
  description:
    "A single feedback item with title, status, vote score, comments, " +
    "and platform — formatted as a Markdown card. Use to cite a specific " +
    "feedback in your response by URI (`pulse://feedback/<id>`).",
  uriTemplate: "pulse://feedback/{id}",
  isTemplate: true,
  mimeType: "text/markdown",
  scope: "feedback:read",
  paramsSchema: feedbackParamsSchema,
  read: async ({ id }, ctx) => {
    const detail = await loadFeedbackDetail(id);
    const text = formatFeedbackCard(detail, ctx.baseUrl);
    return [markdownContent(`pulse://feedback/${detail.id}`, text)];
  },
};

const platformParamsSchema = z.object({ slug: platformSlugSchema });
type PlatformParams = z.infer<typeof platformParamsSchema>;

const TERMINAL_STATUSES = [
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
  "NOT_A_BUG",
] as const;

const FEEDBACK_LIST_INCLUDE = {
  platform: { select: { name: true, slug: true } },
  author: { select: { name: true } },
  feedbackLabels: { include: { label: { select: { name: true } } } },
  comments: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
  votes: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
} as const;

function formatPlatformOverview(args: {
  baseUrl: string;
  platform: {
    name: string;
    slug: string;
    description: string | null;
    serviceStatus: string;
  };
  totalCount: number;
  openCount: number;
  recent: ExternalFeedbackItem[];
}): string {
  const { baseUrl, platform, totalCount, openCount, recent } = args;
  const lines: string[] = [];
  const url = `${trimSlashes(baseUrl)}/platforms/${platform.slug}`;
  lines.push(`# [${platform.name}](${url})`);
  lines.push(
    `${platformStatusLabel(platform.serviceStatus)}  ·  ` +
      `**${openCount}** open  ·  ${totalCount} total`,
  );
  if (platform.description) {
    lines.push("");
    lines.push(`> ${platform.description}`);
  }
  lines.push("");
  lines.push("## Recent activity");
  lines.push("");
  lines.push(
    formatFeedbackList(recent, baseUrl, {
      showPlatform: false,
      total: totalCount,
    }),
  );
  return lines.join("\n");
}

const platformsResource: ResourceDefinition<PlatformParams> = {
  name: "platform",
  description:
    "Platform overview: name, service status, feedback counts, and the " +
    "5 most recent items. Use to anchor a response in a specific product " +
    "by URI (`pulse://platforms/<slug>`).",
  uriTemplate: "pulse://platforms/{slug}",
  isTemplate: true,
  mimeType: "text/markdown",
  scope: "feedback:read",
  paramsSchema: platformParamsSchema,
  read: async ({ slug }, ctx) => {
    const platform = await prisma.platform.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        serviceStatus: true,
        _count: { select: { feedback: true } },
      },
    });
    if (!platform) {
      throw new McpToolError(mcpError("not_found"));
    }

    const [openCount, recentRows] = await Promise.all([
      prisma.feedback.count({
        where: {
          platformId: platform.id,
          status: { notIn: [...TERMINAL_STATUSES] },
        },
      }),
      prisma.feedback.findMany({
        where: { platformId: platform.id },
        orderBy: { updatedAt: "desc" },
        take: 5,
        include: FEEDBACK_LIST_INCLUDE,
      }),
    ]);

    const recent = recentRows.map((r) =>
      toExternalFeedback(r as unknown as Record<string, unknown>),
    );

    const text = formatPlatformOverview({
      baseUrl: ctx.baseUrl,
      platform: {
        name: platform.name,
        slug: platform.slug,
        description: platform.description,
        serviceStatus: platform.serviceStatus,
      },
      totalCount: platform._count.feedback,
      openCount,
      recent,
    });

    return [markdownContent(`pulse://platforms/${platform.slug}`, text)];
  },
};

type MeParams = Record<string, never>;

interface MeProfile {
  name: string;
  role: string;
}

interface MeStats {
  points: number;
  rank?: number;
}

interface MeCounts {
  authored: number;
  voted: number;
  watching: number;
  commented: number;
}

const RECENT_LIMIT = 3;

async function loadMeData(userId: string): Promise<{
  profile: MeProfile;
  stats: MeStats | null;
  badges: Array<{ key: string; earnedAt: string }>;
  counts: MeCounts;
  recent: {
    authored: ExternalFeedbackItem[];
    voted: ExternalFeedbackItem[];
    watching: ExternalFeedbackItem[];
    commented: ExternalFeedbackItem[];
  };
}> {
  const userP = prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, role: true },
  });

  const statsP = prisma.userStats.findUnique({ where: { userId } });

  const badgesP = prisma.userBadge.findMany({
    where: { userId },
    orderBy: { earnedAt: "desc" },
    select: { badgeKey: true, earnedAt: true },
  });

  const authoredCountP = prisma.feedback.count({ where: { authorId: userId } });
  const votedCountP = prisma.vote.count({
    where: { userId, value: 1 },
  });
  const watchingCountP = prisma.feedbackWatcher.count({ where: { userId } });
  const commentedDistinctP = prisma.comment.findMany({
    where: { userId },
    select: { feedbackId: true },
    distinct: ["feedbackId"],
  });

  const authoredRowsP = prisma.feedback.findMany({
    where: { authorId: userId },
    orderBy: { updatedAt: "desc" },
    take: RECENT_LIMIT,
    include: FEEDBACK_LIST_INCLUDE,
  });
  const votedRowsP = prisma.vote.findMany({
    where: { userId, value: 1 },
    orderBy: { createdAt: "desc" },
    take: RECENT_LIMIT,
    include: { feedback: { include: FEEDBACK_LIST_INCLUDE } },
  });
  const watchingRowsP = prisma.feedbackWatcher.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: RECENT_LIMIT,
    include: { feedback: { include: FEEDBACK_LIST_INCLUDE } },
  });
  const commentedDistinctRecentP = prisma.comment.findMany({
    where: { userId },
    select: { feedbackId: true, createdAt: true },
    orderBy: { createdAt: "desc" },
    distinct: ["feedbackId"],
    take: RECENT_LIMIT,
  });

  const [
    user,
    stats,
    badgeRows,
    authoredCount,
    votedCount,
    watchingCount,
    commentedDistinct,
    authoredRows,
    votedRows,
    watchingRows,
    commentedDistinctRecent,
  ] = await Promise.all([
    userP,
    statsP,
    badgesP,
    authoredCountP,
    votedCountP,
    watchingCountP,
    commentedDistinctP,
    authoredRowsP,
    votedRowsP,
    watchingRowsP,
    commentedDistinctRecentP,
  ]);

  if (!user) {
    // PAT was valid but the user row vanished — surface as not_found
    // instead of leaking a 500 to the LLM.
    throw new McpToolError(mcpError("not_found"));
  }

  let rank: number | undefined;
  if (stats) {
    const ahead = await prisma.userStats.count({
      where: { totalPoints: { gt: stats.totalPoints } },
    });
    rank = ahead + 1;
  }

  const commentedRows =
    commentedDistinctRecent.length === 0
      ? []
      : await prisma.feedback.findMany({
          where: {
            id: { in: commentedDistinctRecent.map((c) => c.feedbackId) },
          },
          include: FEEDBACK_LIST_INCLUDE,
        });

  const commentedById = new Map<string, (typeof commentedRows)[number]>();
  for (const r of commentedRows) commentedById.set(r.id, r);
  const commentedOrdered: ExternalFeedbackItem[] = [];
  for (const c of commentedDistinctRecent) {
    const r = commentedById.get(c.feedbackId);
    if (r) {
      commentedOrdered.push(
        toExternalFeedback(r as unknown as Record<string, unknown>),
      );
    }
  }

  const authored = authoredRows.map((r) =>
    toExternalFeedback(r as unknown as Record<string, unknown>),
  );
  const voted = votedRows
    .map((row) => row.feedback)
    .filter((fb): fb is NonNullable<typeof fb> => fb !== null && fb !== undefined)
    .map((fb) => toExternalFeedback(fb as unknown as Record<string, unknown>));
  const watching = watchingRows
    .map((row) => row.feedback)
    .filter((fb): fb is NonNullable<typeof fb> => fb !== null && fb !== undefined)
    .map((fb) => toExternalFeedback(fb as unknown as Record<string, unknown>));

  return {
    profile: {
      name: user.name ?? "Anonymous",
      role: user.role,
    },
    stats: stats ? { points: stats.totalPoints, rank } : null,
    badges: badgeRows.map((b) => ({
      key: b.badgeKey,
      earnedAt: b.earnedAt.toISOString(),
    })),
    counts: {
      authored: authoredCount,
      voted: votedCount,
      watching: watchingCount,
      commented: commentedDistinct.length,
    },
    recent: {
      authored,
      voted,
      watching,
      commented: commentedOrdered,
    },
  };
}

function formatMeOverview(
  data: Awaited<ReturnType<typeof loadMeData>>,
  baseUrl: string,
): string {
  const lines: string[] = [];
  lines.push(`# ${data.profile.name}`);
  lines.push(`👤 ${data.profile.role}`);

  if (data.stats) {
    const rankPart =
      data.stats.rank !== undefined ? `  ·  🏆 Rank #${data.stats.rank}` : "";
    lines.push(
      `⚡ **${data.stats.points.toLocaleString()} points**${rankPart}`,
    );
  } else {
    lines.push("⚡ No points yet — submit feedback, vote, or comment to start earning.");
  }

  if (data.badges.length > 0) {
    const top = data.badges.slice(0, 5);
    lines.push("");
    lines.push("## Badges");
    for (const b of top) {
      lines.push(`- 🎖️ \`${b.key}\` — earned ${formatRelativeTime(b.earnedAt)}`);
    }
    if (data.badges.length > top.length) {
      lines.push(`- _…and ${data.badges.length - top.length} more_`);
    }
  }

  lines.push("");
  lines.push("## Activity");
  lines.push(
    `- ✍️ **${data.counts.authored}** authored` +
      `  ·  ▲ **${data.counts.voted}** voted` +
      `  ·  👀 **${data.counts.watching}** watching` +
      `  ·  💬 **${data.counts.commented}** commented`,
  );

  const renderRecent = (
    heading: string,
    items: ExternalFeedbackItem[],
    emptyHint: string,
  ): void => {
    lines.push("");
    lines.push(`### ${heading}`);
    if (items.length === 0) {
      lines.push(`_${emptyHint}_`);
      return;
    }
    for (const item of items) {
      const url = `${trimSlashes(baseUrl)}/feedback/${item.id}`;
      lines.push(
        `- [${item.title}](${url}) · ▲ ${item.voteScore} · ${formatRelativeTime(item.lastActivityAt)}`,
      );
    }
  };

  renderRecent("Recent authored", data.recent.authored, "No feedback yet.");
  renderRecent("Recent voted", data.recent.voted, "No votes cast yet.");
  renderRecent("Recent watching", data.recent.watching, "Not watching anything yet.");
  renderRecent("Recent commented", data.recent.commented, "No comments yet.");

  return lines.join("\n");
}

const meResource: ResourceDefinition<MeParams> = {
  name: "me",
  description:
    "Your Feedback Center profile: name, role, points, badges, and recent " +
    "counts of authored / voted / watching / commented items. Use to " +
    "ground responses in the current user's footprint.",
  uriTemplate: "pulse://me",
  isTemplate: false,
  mimeType: "text/markdown",
  scope: "feedback:read",
  read: async (_params, ctx) => {
    const data = await loadMeData(ctx.userId);
    const text = formatMeOverview(data, ctx.baseUrl);
    return [markdownContent("pulse://me", text)];
  },
};

export function getAllResources(): ResourceDefinition[] {
  return [
    feedbackResource as ResourceDefinition,
    platformsResource as ResourceDefinition,
    meResource as ResourceDefinition,
  ];
}

export const resources = {
  feedback: feedbackResource,
  platform: platformsResource,
  me: meResource,
} as const;
