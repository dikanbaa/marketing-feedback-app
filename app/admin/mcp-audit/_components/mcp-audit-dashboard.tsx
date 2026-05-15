"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  ShieldAlert,
} from "lucide-react";
import type { McpAuditOutcome } from "@prisma/client";

import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import type { AuditFilters } from "../page";

const OUTCOME_META: Record<
  McpAuditOutcome,
  { label: string; color: string; tone: string }
> = {
  SUCCESS: {
    label: "Success",
    color: "var(--chart-2, oklch(0.7 0.15 145))",
    tone: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  DENIED_AUTH: {
    label: "Denied · Auth",
    color: "var(--chart-3, oklch(0.65 0.2 30))",
    tone: "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300",
  },
  DENIED_SCOPE: {
    label: "Denied · Scope",
    color: "var(--chart-4, oklch(0.7 0.18 60))",
    tone: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200",
  },
  DENIED_RATE: {
    label: "Denied · Rate",
    color: "var(--chart-5, oklch(0.7 0.15 290))",
    tone: "border-purple-200 bg-purple-50 text-purple-800 dark:border-purple-900/50 dark:bg-purple-950/40 dark:text-purple-300",
  },
  INVALID_INPUT: {
    label: "Invalid input",
    color: "var(--chart-1, oklch(0.65 0.18 240))",
    tone: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300",
  },
  DOWNSTREAM_ERROR: {
    label: "Downstream error",
    color: "oklch(0.55 0.04 260)",
    tone: "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300",
  },
};

const RANGE_LABELS: Record<AuditFilters["range"], string> = {
  "24h": "Last 24 hours",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  custom: "Custom range",
};

type Row = {
  id: string;
  createdAt: string;
  user: { id: string; name: string | null; email: string | null };
  tokenPrefix: string | null;
  tokenName: string | null;
  toolName: string;
  scope: string;
  outcome: McpAuditOutcome;
  errorCode: string | null;
  latencyMs: number;
  ipPrefix: string;
};

type OutcomeBucket = { day: string } & Record<McpAuditOutcome, number>;

type TopUser = {
  id: string;
  name: string;
  email: string | null;
  count: number;
};

type TopTool = { name: string; count: number };

type Props = {
  filters: AuditFilters;
  rows: Row[];
  totalCount: number;
  page: number;
  totalPages: number;
  pageSize: number;
  tools: string[];
  outcomes: McpAuditOutcome[];
  outcomesOverTime: OutcomeBucket[];
  topUsers: TopUser[];
  topTools: TopTool[];
  chartWindowDays: number;
};

function formatRelative(iso: string): string {
  const then = new Date(iso);
  const diffMs = Date.now() - then.getTime();
  const diffSec = Math.round(diffMs / 1000);
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return then.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: diffDay > 365 ? "numeric" : undefined,
  });
}

function formatAbsolute(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function buildHref(
  next: Partial<AuditFilters & { page: number }>,
  current: AuditFilters
): string {
  const params = new URLSearchParams();
  const merged = { ...current, ...next } as AuditFilters & { page: number };
  if (merged.user) params.set("user", merged.user);
  if (merged.tool) params.set("tool", merged.tool);
  if (merged.outcome) params.set("outcome", merged.outcome);
  if (merged.range) params.set("range", merged.range);
  if (merged.range === "custom" && merged.from) params.set("from", merged.from);
  if (merged.range === "custom" && merged.to) params.set("to", merged.to);
  if (merged.page && merged.page > 1) params.set("page", String(merged.page));
  const qs = params.toString();
  return qs ? `?${qs}` : "?";
}

const SUCCESS_COLOR = "oklch(0.7 0.15 145)";

const chartConfig: ChartConfig = {
  SUCCESS: { label: "Success", color: SUCCESS_COLOR },
  DENIED_AUTH: { label: "Denied · Auth", color: "oklch(0.65 0.2 30)" },
  DENIED_SCOPE: { label: "Denied · Scope", color: "oklch(0.72 0.18 60)" },
  DENIED_RATE: { label: "Denied · Rate", color: "oklch(0.7 0.15 290)" },
  INVALID_INPUT: { label: "Invalid input", color: "oklch(0.65 0.18 240)" },
  DOWNSTREAM_ERROR: {
    label: "Downstream error",
    color: "oklch(0.55 0.04 260)",
  },
  count: { label: "Calls", color: "oklch(0.6 0.18 250)" },
};

export function McpAuditDashboard(props: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userInput, setUserInput] = React.useState(props.filters.user);
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    setUserInput(props.filters.user);
  }, [props.filters.user]);

  const pushFilter = React.useCallback(
    (next: Partial<AuditFilters & { page: number }>) => {
      router.push(`/admin/mcp-audit${buildHref({ ...next, page: 1 }, props.filters)}`);
    },
    [props.filters, router]
  );

  const handleUserChange = (value: string) => {
    setUserInput(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pushFilter({ user: value });
    }, 350);
  };

  const exportHref = React.useMemo(() => {
    const params = new URLSearchParams(searchParams?.toString() ?? "");
    params.delete("page");
    return `/api/admin/mcp-audit/export?${params.toString()}`;
  }, [searchParams]);

  const showingFrom = props.totalCount === 0 ? 0 : (props.page - 1) * props.pageSize + 1;
  const showingTo = Math.min(props.page * props.pageSize, props.totalCount);

  return (
    <TooltipProvider>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.25, 0.4, 0.25, 1] }}
        className="space-y-8"
      >
        <PageHeader
          title="MCP Audit Log"
          description="Every MCP call is recorded with outcome, latency, and a truncated IP. No tool inputs or outputs are stored."
          actions={
            <Button asChild variant="secondary" size="sm">
              <a href={exportHref} download>
                <Download className="size-4" />
                Export CSV
              </a>
            </Button>
          }
        />

        <ChartsSection
          outcomesOverTime={props.outcomesOverTime}
          topUsers={props.topUsers}
          topTools={props.topTools}
          chartWindowDays={props.chartWindowDays}
        />

        <Card>
          <CardHeader className="space-y-3">
            <div className="flex items-center gap-2">
              <Filter className="size-4 text-muted-foreground" />
              <CardTitle className="text-base">Filters</CardTitle>
            </div>
            <CardDescription>
              Filtering applies to the table only. Charts always show the last
              7 days for context.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="audit-user"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  User
                </label>
                <Input
                  id="audit-user"
                  placeholder="Name or email"
                  value={userInput}
                  onChange={(e) => handleUserChange(e.target.value)}
                />
              </div>
              <div>
                <label
                  htmlFor="audit-tool"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Tool
                </label>
                <Select
                  value={props.filters.tool || "__all__"}
                  onValueChange={(v) =>
                    pushFilter({ tool: v === "__all__" ? "" : v })
                  }
                >
                  <SelectTrigger id="audit-tool">
                    <SelectValue placeholder="All tools" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All tools</SelectItem>
                    {props.tools.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label
                  htmlFor="audit-outcome"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Outcome
                </label>
                <Select
                  value={props.filters.outcome || "__all__"}
                  onValueChange={(v) =>
                    pushFilter({ outcome: v === "__all__" ? "" : v })
                  }
                >
                  <SelectTrigger id="audit-outcome">
                    <SelectValue placeholder="All outcomes" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">All outcomes</SelectItem>
                    {props.outcomes.map((o) => (
                      <SelectItem key={o} value={o}>
                        {OUTCOME_META[o].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label
                  htmlFor="audit-range"
                  className="mb-1 block text-xs font-medium text-muted-foreground"
                >
                  Range
                </label>
                <Select
                  value={props.filters.range}
                  onValueChange={(v) =>
                    pushFilter({ range: v as AuditFilters["range"] })
                  }
                >
                  <SelectTrigger id="audit-range">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(RANGE_LABELS) as AuditFilters["range"][]).map(
                      (k) => (
                        <SelectItem key={k} value={k}>
                          {RANGE_LABELS[k]}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {props.filters.range === "custom" ? (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="audit-from"
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    From
                  </label>
                  <Input
                    id="audit-from"
                    type="datetime-local"
                    defaultValue={props.filters.from ?? ""}
                    onChange={(e) => pushFilter({ from: e.target.value })}
                  />
                </div>
                <div>
                  <label
                    htmlFor="audit-to"
                    className="mb-1 block text-xs font-medium text-muted-foreground"
                  >
                    To
                  </label>
                  <Input
                    id="audit-to"
                    type="datetime-local"
                    defaultValue={props.filters.to ?? ""}
                    onChange={(e) => pushFilter({ to: e.target.value })}
                  />
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Audit Events</CardTitle>
              <CardDescription>
                {props.totalCount === 0
                  ? "No events match the current filters."
                  : `Showing ${showingFrom.toLocaleString()}–${showingTo.toLocaleString()} of ${props.totalCount.toLocaleString()}`}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="px-0 sm:px-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-border/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2 font-medium">When</th>
                    <th className="px-4 py-2 font-medium">User</th>
                    <th className="px-4 py-2 font-medium">Token</th>
                    <th className="px-4 py-2 font-medium">Tool</th>
                    <th className="px-4 py-2 font-medium">Scope</th>
                    <th className="px-4 py-2 font-medium">Outcome</th>
                    <th className="px-4 py-2 text-right font-medium">Latency</th>
                    <th className="px-4 py-2 font-medium">IP</th>
                  </tr>
                </thead>
                <tbody>
                  {props.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-4 py-12 text-center text-muted-foreground"
                      >
                        <ShieldAlert className="mx-auto mb-2 size-6 opacity-60" />
                        Nothing here yet.
                      </td>
                    </tr>
                  ) : (
                    props.rows.map((r) => (
                      <tr
                        key={r.id}
                        className="border-b border-border/40 transition-colors hover:bg-muted/40"
                      >
                        <td className="whitespace-nowrap px-4 py-2 text-muted-foreground">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span>{formatRelative(r.createdAt)}</span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {formatAbsolute(r.createdAt)}
                            </TooltipContent>
                          </Tooltip>
                        </td>
                        <td className="px-4 py-2">
                          <div className="flex flex-col">
                            <span className="font-medium text-foreground">
                              {r.user.name ?? "Unnamed"}
                            </span>
                            {r.user.email ? (
                              <span className="text-xs text-muted-foreground">
                                {r.user.email}
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-4 py-2">
                          {r.tokenPrefix ? (
                            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                              {r.tokenPrefix}
                            </code>
                          ) : (
                            <span className="text-xs italic text-muted-foreground">
                              revoked
                            </span>
                          )}
                          {r.tokenName ? (
                            <div className="text-xs text-muted-foreground">
                              {r.tokenName}
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                          {r.toolName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-muted-foreground">
                          {r.scope}
                        </td>
                        <td className="px-4 py-2">
                          <OutcomeBadge outcome={r.outcome} />
                          {r.errorCode ? (
                            <div className="text-xs text-muted-foreground">
                              {r.errorCode}
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
                          {r.latencyMs}ms
                        </td>
                        <td className="whitespace-nowrap px-4 py-2 font-mono text-xs text-muted-foreground">
                          {r.ipPrefix}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {props.totalPages > 1 ? (
              <div className="flex items-center justify-between border-t border-border/40 px-4 py-3 text-sm">
                <div className="text-muted-foreground">
                  Page {props.page} of {props.totalPages}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    asChild={props.page > 1}
                    disabled={props.page <= 1}
                  >
                    {props.page > 1 ? (
                      <a
                        href={`/admin/mcp-audit${buildHref(
                          { page: props.page - 1 },
                          props.filters
                        )}`}
                      >
                        <ChevronLeft className="size-4" />
                        Previous
                      </a>
                    ) : (
                      <span>
                        <ChevronLeft className="size-4" />
                        Previous
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    asChild={props.page < props.totalPages}
                    disabled={props.page >= props.totalPages}
                  >
                    {props.page < props.totalPages ? (
                      <a
                        href={`/admin/mcp-audit${buildHref(
                          { page: props.page + 1 },
                          props.filters
                        )}`}
                      >
                        Next
                        <ChevronRight className="size-4" />
                      </a>
                    ) : (
                      <span>
                        Next
                        <ChevronRight className="size-4" />
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </motion.div>
    </TooltipProvider>
  );
}

function OutcomeBadge({ outcome }: { outcome: McpAuditOutcome }) {
  const meta = OUTCOME_META[outcome];
  return (
    <Badge
      variant="outline"
      className={cn("border", meta.tone)}
    >
      {meta.label}
    </Badge>
  );
}

function ChartsSection({
  outcomesOverTime,
  topUsers,
  topTools,
  chartWindowDays,
}: {
  outcomesOverTime: OutcomeBucket[];
  topUsers: TopUser[];
  topTools: TopTool[];
  chartWindowDays: number;
}) {
  const totalCalls = outcomesOverTime.reduce(
    (acc, b) =>
      acc +
      b.SUCCESS +
      b.DENIED_AUTH +
      b.DENIED_SCOPE +
      b.DENIED_RATE +
      b.INVALID_INPUT +
      b.DOWNSTREAM_ERROR,
    0
  );

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle className="text-base">Outcomes · last {chartWindowDays} days</CardTitle>
          <CardDescription>
            {totalCalls.toLocaleString()} total calls
          </CardDescription>
        </CardHeader>
        <CardContent>
          {totalCalls === 0 ? (
            <EmptyChart message="No traffic in the last 7 days" />
          ) : (
            <ChartContainer config={chartConfig} className="h-[220px] w-full">
              <AreaChart
                accessibilityLayer
                data={outcomesOverTime}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="day"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tickFormatter={(value: string) => {
                    const d = new Date(value);
                    return d.toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    });
                  }}
                />
                <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                <ChartTooltip content={<ChartTooltipContent />} />
                {(
                  [
                    "SUCCESS",
                    "DENIED_AUTH",
                    "DENIED_SCOPE",
                    "DENIED_RATE",
                    "INVALID_INPUT",
                    "DOWNSTREAM_ERROR",
                  ] as McpAuditOutcome[]
                ).map((key) => (
                  <Area
                    key={key}
                    type="monotone"
                    dataKey={key}
                    stackId="outcomes"
                    stroke={chartConfig[key].color}
                    fill={chartConfig[key].color}
                    fillOpacity={0.35}
                  />
                ))}
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top users · 7 days</CardTitle>
          <CardDescription>
            {topUsers.length === 0
              ? "No active callers"
              : `${topUsers.length} of ${topUsers.length}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topUsers.length === 0 ? (
            <EmptyChart message="No callers" />
          ) : (
            <ChartContainer config={chartConfig} className="h-[260px] w-full">
              <BarChart
                accessibilityLayer
                data={topUsers}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={120}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: string) =>
                    v.length > 16 ? `${v.slice(0, 16)}…` : v
                  }
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[4, 4, 4, 4]}>
                  {topUsers.map((u, i) => (
                    <Cell
                      key={u.id}
                      fill={
                        i === 0
                          ? SUCCESS_COLOR
                          : "oklch(0.6 0.18 250 / 0.85)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Top tools · 7 days</CardTitle>
          <CardDescription>
            {topTools.length === 0
              ? "No tools called yet"
              : `${topTools.length} of ${topTools.length}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topTools.length === 0 ? (
            <EmptyChart message="No calls" />
          ) : (
            <ChartContainer config={chartConfig} className="h-[260px] w-full">
              <BarChart
                accessibilityLayer
                data={topTools}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={180}
                  tickLine={false}
                  axisLine={false}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[4, 4, 4, 4]}>
                  {topTools.map((t, i) => (
                    <Cell
                      key={t.name}
                      fill={
                        i === 0
                          ? SUCCESS_COLOR
                          : i < 3
                            ? "oklch(0.65 0.15 250 / 0.95)"
                            : "oklch(0.6 0.05 260 / 0.6)"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[220px] items-center justify-center rounded-md border border-dashed border-border/60 text-sm text-muted-foreground">
      {message}
    </div>
  );
}
