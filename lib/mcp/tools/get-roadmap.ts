/**
 * MCP tool: `feedback_center_get_roadmap`
 *
 * Surfaces the public roadmap — published (and optionally archived) releases
 * with their items grouped by platform. Items can come from three sources:
 *   - FEEDBACK     (linked to an existing feedback item)
 *   - CUSTOM       (admin-authored initiative, no feedback link)
 *   - GITHUB_ISSUE (external GitHub issue tracked in the release)
 *
 * Privacy contract:
 *   - DRAFT releases NEVER appear in output. They are admin-only working state.
 *   - `isVisible: false` items NEVER appear. The flag is a per-item visibility
 *     toggle distinct from release status.
 *   - Linked feedback exposes only the public `ExternalFeedbackItem`-like
 *     subset (id, title, status, voteScore). NEVER author email or internal IDs.
 *
 * Scope required: `feedback:read` (enforced by the route handler in T24,
 * not inside this file — handlers are scope-agnostic and pure).
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { formatRoadmap } from "@/lib/mcp/formatters";
import { platformSlugSchema } from "@/lib/validations/schemas";

export const TOOL_NAME = "feedback_center_get_roadmap" as const;

export const description =
  "Show the public roadmap for one or all platforms — releases " +
  "(DRAFT/PUBLISHED/ARCHIVED), target dates, and items (linked feedback, " +
  "custom items, GitHub issues). Use when the user asks 'what's planned " +
  "for Q3', 'what's on the roadmap for X', or 'what release is feedback Y in'.";

export const inputSchema = z.object({
  platformSlug: platformSlugSchema.optional(),
  includeArchived: z.boolean().default(false),
});

export type GetRoadmapInput = z.input<typeof inputSchema>;
export type GetRoadmapParsed = z.output<typeof inputSchema>;

/** Per-call context injected by the route handler. */
export interface ToolContext {
  baseUrl: string;
}

/** Public item shape — kind-tagged union over the three RoadmapItemType values. */
export type PublicRoadmapItem =
  | {
      kind: "FEEDBACK";
      title: string;
      url: string;
      status: string;
      voteScore: number;
    }
  | {
      kind: "CUSTOM";
      title: string;
      description: string | null;
    }
  | {
      kind: "GITHUB_ISSUE";
      title: string;
      url: string | null;
      state: string | null;
      number: number | null;
    };

/** Public release shape — only fields safe to surface to LLM clients. */
export interface PublicRelease {
  id: string;
  name: string;
  description: string | null;
  status: "PUBLISHED" | "ARCHIVED";
  targetDate: string | null;
  platformSlug: string;
  platformName: string;
  items: PublicRoadmapItem[];
}

export type GetRoadmapStructured =
  | { releases: PublicRelease[] }
  | { releases: Record<string, PublicRelease[]> };

export interface ToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: GetRoadmapStructured;
}

const trimSlashes = (s: string): string => s.replace(/\/+$/, "");

const feedbackUrl = (baseUrl: string, id: string): string =>
  `${trimSlashes(baseUrl)}/feedback/${id}`;

/**
 * Privacy boundary: maps a raw Prisma row into the public discriminated
 * union, stripping fields that must NEVER reach LLM clients (author email,
 * internal IDs beyond the safe `feedback.id`).
 */
function toPublicItem(
  row: {
    type: string;
    title: string | null;
    description: string | null;
    githubIssueUrl: string | null;
    githubIssueNumber: number | null;
    githubIssueState: string | null;
    feedback: {
      id: string;
      title: string;
      status: string;
      voteScore: number;
    } | null;
  },
  baseUrl: string,
): PublicRoadmapItem | null {
  if (row.type === "FEEDBACK") {
    if (!row.feedback) return null; // orphaned link — skip silently
    return {
      kind: "FEEDBACK",
      title: row.feedback.title,
      url: feedbackUrl(baseUrl, row.feedback.id),
      status: row.feedback.status,
      voteScore: row.feedback.voteScore,
    };
  }
  if (row.type === "CUSTOM") {
    return {
      kind: "CUSTOM",
      title: row.title ?? "(untitled initiative)",
      description: row.description,
    };
  }
  if (row.type === "GITHUB_ISSUE") {
    return {
      kind: "GITHUB_ISSUE",
      title: row.title ?? "(untitled GitHub issue)",
      url: row.githubIssueUrl,
      state: row.githubIssueState,
      number: row.githubIssueNumber,
    };
  }
  return null;
}

function toFormatterItem(item: PublicRoadmapItem): {
  kind: "FEEDBACK" | "CUSTOM" | "GITHUB_ISSUE";
  title: string;
  url?: string;
  status?: string;
} {
  if (item.kind === "FEEDBACK") {
    return {
      kind: "FEEDBACK",
      title: item.title,
      url: item.url,
      status: item.status,
    };
  }
  if (item.kind === "GITHUB_ISSUE") {
    return {
      kind: "GITHUB_ISSUE",
      title: item.title,
      url: item.url ?? undefined,
      status: item.state ?? undefined,
    };
  }
  return {
    kind: "CUSTOM",
    title: item.title,
  };
}

export async function handler(
  rawInput: unknown,
  ctx: ToolContext,
): Promise<ToolResult> {
  const parsed = inputSchema.parse(rawInput);
  const { platformSlug, includeArchived } = parsed;

  // DRAFT is NEVER included — admins use it for internal working state.
  const statusFilter: Array<"PUBLISHED" | "ARCHIVED"> = includeArchived
    ? ["PUBLISHED", "ARCHIVED"]
    : ["PUBLISHED"];

  const where = {
    status: { in: statusFilter },
    ...(platformSlug
      ? { platform: { slug: platformSlug } }
      : {}),
  };

  const rows = await prisma.roadmapRelease.findMany({
    where,
    orderBy: [
      { platformId: "asc" },
      { position: "asc" },
      { targetDate: "asc" },
    ],
    include: {
      platform: { select: { name: true, slug: true } },
      items: {
        where: { isVisible: true },
        orderBy: { position: "asc" },
        include: {
          feedback: {
            select: {
              id: true,
              title: true,
              status: true,
              voteScore: true,
            },
          },
        },
      },
    },
  });

  const publicReleases: PublicRelease[] = rows
    // Defense-in-depth: even if a DRAFT row reaches us (mock injection,
    // future where-clause bug), drop it before projection. DRAFT is admin-
    // only working state and MUST NEVER appear in public output.
    .filter((r) => r.status === "PUBLISHED" || r.status === "ARCHIVED")
    .map((release) => ({
      id: release.id,
      name: release.name,
      description: release.description,
      status: release.status as "PUBLISHED" | "ARCHIVED",
      targetDate:
        release.targetDate instanceof Date
          ? release.targetDate.toISOString()
          : (release.targetDate as string | null),
      platformSlug: release.platform.slug,
      platformName: release.platform.name,
      items: release.items
        // Same belt-and-braces principle for hidden items.
        .filter((item) => item.isVisible !== false)
        .map((item) => toPublicItem(item, ctx.baseUrl))
        .filter((i): i is PublicRoadmapItem => i !== null),
    }));

  let structuredContent: GetRoadmapStructured;
  if (platformSlug) {
    structuredContent = { releases: publicReleases };
  } else {
    const grouped: Record<string, PublicRelease[]> = {};
    for (const r of publicReleases) {
      if (!grouped[r.platformSlug]) grouped[r.platformSlug] = [];
      grouped[r.platformSlug].push(r);
    }
    structuredContent = { releases: grouped };
  }

  let text: string;
  if (publicReleases.length === 0) {
    text = platformSlug
      ? "🗺️ No published releases for this platform yet."
      : formatRoadmap([], ctx.baseUrl);
  } else if (platformSlug) {
    text = formatRoadmap(
      publicReleases.map((r) => ({
        name: r.name,
        status: r.status,
        targetDate: r.targetDate,
        items: r.items.map(toFormatterItem),
      })),
      ctx.baseUrl,
    );
  } else {
    const sections: string[] = [];
    const slugs = Object.keys(
      (structuredContent as { releases: Record<string, PublicRelease[]> })
        .releases,
    );
    for (const slug of slugs) {
      const group = (
        structuredContent as { releases: Record<string, PublicRelease[]> }
      ).releases[slug];
      if (!group || group.length === 0) continue;
      const platformName = group[0].platformName;
      sections.push(`# ${platformName}`);
      sections.push(
        formatRoadmap(
          group.map((r) => ({
            name: r.name,
            status: r.status,
            targetDate: r.targetDate,
            items: r.items.map(toFormatterItem),
          })),
          ctx.baseUrl,
        ),
      );
    }
    text = sections.join("\n\n");
  }

  return {
    content: [{ type: "text", text }],
    structuredContent,
  };
}

export const definition = {
  name: TOOL_NAME,
  description,
  inputSchema: inputSchema.shape,
} as const;
