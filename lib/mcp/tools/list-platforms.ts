/**
 * MCP tool: `feedback_center_list_platforms`
 *
 * Lists every platform (product) registered in Feedback Center with its service status,
 * total feedback count, and count of "open" (non-terminal) feedback items.
 *
 * This tool is the canonical entry point for "what's in Feedback Center?" — it's
 * parameterless and read-only, so it's the most likely first call for a new
 * user, and the slugs it returns feed every other tool's `platform` filter.
 *
 * Source-of-truth alignment:
 *   The Prisma query and `ExternalPlatform[]` mapping mirror
 *   `app/api/external/platforms/route.ts` exactly so MCP and the external
 *   REST API stay in lockstep — there is one canonical platform shape, only
 *   the transport differs.
 *
 * "Open" definition (must match the REST endpoint):
 *   status NOT IN [COMPLETED, DECLINED, FIXED, SHIPPED, NOT_A_BUG]
 *
 * Scope required: `feedback:read` (enforced by the route handler in T24,
 * not inside this file — handlers are scope-agnostic and pure).
 */
import { z } from "zod";
import { prisma } from "@/lib/db";
import type { ExternalPlatform } from "@/lib/external/types";
import { formatPlatformList } from "@/lib/mcp/formatters";

/** No parameters — small list, no pagination, no filters. */
export const inputSchema = z.object({});
export type Input = z.infer<typeof inputSchema>;

/**
 * Per-call context injected by the route handler. `baseUrl` is the public
 * origin of the Feedback Center deployment (e.g. `https://pulse.example`), used by
 * formatters to build absolute links into Markdown.
 */
export interface ToolContext {
  baseUrl: string;
}

export interface ToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: { platforms: ExternalPlatform[] };
}

export const name = "feedback_center_list_platforms" as const;

export const description =
  "List all platforms (products) in Feedback Center with their service status, " +
  "feedback counts, and slugs. Use when the user asks 'what platforms are " +
  "in Feedback Center', needs a slug to filter other tools by, or wants an overview " +
  "of which products are tracked.";

/** Statuses considered terminal — feedback in these states is NOT "open". */
const TERMINAL_STATUSES = [
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
  "NOT_A_BUG",
] as const;

export const handler = async (
  _input: Input,
  ctx: ToolContext,
): Promise<ToolResult> => {
  const rows = await prisma.platform.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { feedback: true },
      },
      feedback: {
        where: {
          status: {
            notIn: [...TERMINAL_STATUSES],
          },
        },
        select: { id: true },
      },
    },
  });

  const platforms: ExternalPlatform[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    serviceStatus: p.serviceStatus,
    feedbackCount: p._count.feedback,
    openCount: p.feedback.length,
    color: p.color,
  }));

  const markdown = formatPlatformList(platforms, ctx.baseUrl);

  return {
    content: [{ type: "text", text: markdown }],
    structuredContent: { platforms },
  };
};

/**
 * Combined config object passed to `McpServer.registerTool` in T24. Kept
 * separate from `handler` so the handler stays trivially unit-testable
 * without the SDK in scope.
 *
 * `inputSchema` here is the raw Zod shape (what the SDK wants), not the
 * wrapped `z.object(...)` — the SDK calls `z.object(rawShape)` itself.
 */
export const definition = {
  name,
  description,
  inputSchema: inputSchema.shape,
} as const;
