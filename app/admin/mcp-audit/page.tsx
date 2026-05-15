import type { McpAuditOutcome, Prisma } from "@prisma/client";

import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { TOOL_SCOPES } from "@/lib/mcp/scopes";

import { McpAuditDashboard } from "./_components/mcp-audit-dashboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "MCP Audit Log",
};

const PAGE_SIZE = 50;
const CHART_WINDOW_DAYS = 7;
const TOP_N = 10;

const OUTCOMES: McpAuditOutcome[] = [
  "SUCCESS",
  "DENIED_AUTH",
  "DENIED_SCOPE",
  "DENIED_RATE",
  "INVALID_INPUT",
  "DOWNSTREAM_ERROR",
];

const RANGE_PRESETS = ["24h", "7d", "30d", "custom"] as const;
type RangePreset = (typeof RANGE_PRESETS)[number];

function isRangePreset(value: string | undefined): value is RangePreset {
  return (RANGE_PRESETS as readonly string[]).includes(value ?? "");
}

function isOutcome(value: string | undefined): value is McpAuditOutcome {
  return OUTCOMES.includes(value as McpAuditOutcome);
}

function isToolName(value: string | undefined): boolean {
  return Boolean(value) && value! in TOOL_SCOPES;
}

function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export type AuditFilters = {
  user: string;
  tool: string;
  outcome: string;
  range: RangePreset;
  from?: string;
  to?: string;
  page: number;
};

function resolveRange(filters: AuditFilters): { start?: Date; end?: Date } {
  if (filters.range === "custom") {
    return { start: parseDate(filters.from), end: parseDate(filters.to) };
  }

  const now = new Date();
  const end = now;
  const start = new Date(now);
  if (filters.range === "24h") {
    start.setHours(start.getHours() - 24);
  } else if (filters.range === "7d") {
    start.setDate(start.getDate() - 7);
  } else if (filters.range === "30d") {
    start.setDate(start.getDate() - 30);
  }
  return { start, end };
}

function buildWhere(filters: AuditFilters): Prisma.McpAuditLogWhereInput {
  const where: Prisma.McpAuditLogWhereInput = {};

  if (isToolName(filters.tool)) {
    where.toolName = filters.tool;
  }
  if (isOutcome(filters.outcome)) {
    where.outcome = filters.outcome as McpAuditOutcome;
  }
  if (filters.user.trim().length > 0) {
    const term = filters.user.trim();
    where.user = {
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { email: { contains: term, mode: "insensitive" } },
      ],
    };
  }
  const { start, end } = resolveRange(filters);
  if (start || end) {
    where.createdAt = {};
    if (start) where.createdAt.gte = start;
    if (end) where.createdAt.lte = end;
  }
  return where;
}

type SearchParams = Promise<{
  user?: string;
  tool?: string;
  outcome?: string;
  range?: string;
  from?: string;
  to?: string;
  page?: string;
}>;

export default async function McpAuditPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdmin();

  const sp = await searchParams;

  const filters: AuditFilters = {
    user: sp.user ?? "",
    tool: isToolName(sp.tool) ? sp.tool! : "",
    outcome: isOutcome(sp.outcome) ? sp.outcome! : "",
    range: isRangePreset(sp.range) ? sp.range! : "7d",
    from: sp.from,
    to: sp.to,
    page: Math.max(1, Number(sp.page) || 1),
  };

  const where = buildWhere(filters);

  const chartWindowStart = new Date();
  chartWindowStart.setDate(chartWindowStart.getDate() - CHART_WINDOW_DAYS);

  const [totalCount, rows, chartWindowRows] = await Promise.all([
    prisma.mcpAuditLog.count({ where }),
    prisma.mcpAuditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: { select: { id: true, name: true, email: true } },
        token: { select: { id: true, prefix: true, last4: true, name: true } },
      },
    }),
    prisma.mcpAuditLog.findMany({
      where: {
        createdAt: { gte: chartWindowStart },
      },
      select: {
        createdAt: true,
        outcome: true,
        toolName: true,
        userId: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const dayBuckets = new Map<string, Record<McpAuditOutcome, number>>();
  for (let i = CHART_WINDOW_DAYS - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    dayBuckets.set(key, {
      SUCCESS: 0,
      DENIED_AUTH: 0,
      DENIED_SCOPE: 0,
      DENIED_RATE: 0,
      INVALID_INPUT: 0,
      DOWNSTREAM_ERROR: 0,
    });
  }
  for (const r of chartWindowRows) {
    const key = r.createdAt.toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key);
    if (bucket) bucket[r.outcome] += 1;
  }
  const outcomesOverTime = Array.from(dayBuckets.entries()).map(
    ([day, counts]) => ({ day, ...counts })
  );

  const userCounts = new Map<
    string,
    { id: string; name: string; email: string | null; count: number }
  >();
  for (const r of chartWindowRows) {
    const u = r.user;
    if (!u) continue;
    const cur = userCounts.get(u.id);
    if (cur) {
      cur.count += 1;
    } else {
      userCounts.set(u.id, {
        id: u.id,
        name: u.name ?? u.email ?? u.id.slice(0, 8),
        email: u.email,
        count: 1,
      });
    }
  }
  const topUsers = Array.from(userCounts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const toolCounts = new Map<string, number>();
  for (const r of chartWindowRows) {
    toolCounts.set(r.toolName, (toolCounts.get(r.toolName) ?? 0) + 1);
  }
  const topTools = Array.from(toolCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, TOP_N);

  const tableRows = rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    user: {
      id: r.user.id,
      name: r.user.name,
      email: r.user.email,
    },
    tokenPrefix: r.token?.prefix ?? null,
    tokenName: r.token?.name ?? null,
    toolName: r.toolName,
    scope: r.scope,
    outcome: r.outcome,
    errorCode: r.errorCode,
    latencyMs: r.latencyMs,
    ipPrefix: r.ipPrefix,
  }));

  return (
    <McpAuditDashboard
      filters={filters}
      rows={tableRows}
      totalCount={totalCount}
      page={filters.page}
      totalPages={totalPages}
      pageSize={PAGE_SIZE}
      tools={Object.keys(TOOL_SCOPES).sort()}
      outcomes={OUTCOMES}
      outcomesOverTime={outcomesOverTime}
      topUsers={topUsers}
      topTools={topTools}
      chartWindowDays={CHART_WINDOW_DAYS}
    />
  );
}
