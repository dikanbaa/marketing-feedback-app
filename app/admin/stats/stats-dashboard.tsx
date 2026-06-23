"use client";

/* ────────────────────────────────────────────────────────────────────
 * Stats / Engagement Dashboard — world-class redesign
 * ──────────────────────────────────────────────────────────────────── */

import * as React from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";

import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bell,
  CheckCircle2,
  Eye,
  FileText,
  Filter,
  Layers,
  MessageSquareText,
  Minus,
  ThumbsUp,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  LabelList,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/* ═══════════════════════════════════════════════════════════════════
   Types
   ═══════════════════════════════════════════════════════════════════ */

export type StatsData = {
  totals: {
    platforms: number;
    feedback: number;
    votes: number;
    comments: number;
    watchers: number;
    users: number;
    notifications: number;
  };
  engagement: {
    votesPerFeedback: number;
    commentsPerFeedback: number;
    watchersPerFeedback: number;
    resolutionRate: number;
    resolvedCount: number;
  };
  activeUsers: {
    last7Days: number;
    last30Days: number;
  };
  feedbackStatus: {
    status: string;
    label: string;
    color: string;
    count: number;
  }[];
  feedbackType: {
    type: string;
    label: string;
    color: string;
    count: number;
  }[];
  platformStats: {
    id: string;
    name: string;
    slug: string;
    feedbackCount: number;
    voteCount: number;
    commentCount: number;
    watcherCount: number;
  }[];
  activitySeries: {
    date: string;
    feedback: number;
    votes: number;
    comments: number;
  }[];
  activityFeed: {
    id: string;
    type: "feedback" | "vote" | "comment" | "watch";
    createdAt: string;
    user: {
      id: string;
      name: string | null;
      email: string | null;
      image: string | null;
    };
    feedback: {
      id: string;
      title: string;
      platform: { name: string; slug: string };
    };
  }[];
  userActivity: {
    id: string;
    name: string | null;
    email: string | null;
    image: string | null;
    feedbackCount: number;
    voteCount: number;
    commentCount: number;
    watchCount: number;
    activityTotal: number;
    lastActiveAt: string | null;
  }[];
  activityWindowDays: number;
  range: {
    days: number;
    start: string;
    end: string;
  };
  /* Per-platform data for client-side filtering */
  activitySeriesByPlatform: Record<
    string,
    { date: string; feedback: number; votes: number; comments: number }[]
  >;
  feedbackStatusByPlatform: Record<
    string,
    { status: string; label: string; color: string; count: number }[]
  >;
  feedbackTypeByPlatform: Record<
    string,
    { type: string; label: string; color: string; count: number }[]
  >;
};

/* ═══════════════════════════════════════════════════════════════════
   Formatters & constants
   ═══════════════════════════════════════════════════════════════════ */

const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const rateFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const rangeOptions = { "7d": 7, "30d": 30, "90d": 90 } as const;

const platformMetricMeta = {
  feedback: { key: "feedbackCount", label: "Submissions", color: "var(--chart-1)" },
  votes: { key: "voteCount", label: "Votes", color: "var(--chart-2)" },
  comments: { key: "commentCount", label: "Discussions", color: "var(--chart-3)" },
  watchers: { key: "watcherCount", label: "Watchers", color: "var(--chart-4)" },
} as const;

type RangeKey = keyof typeof rangeOptions;
type PlatformMetricKey = keyof typeof platformMetricMeta;
type ActivityEvent = StatsData["activityFeed"][number];
type ActivityFilter = "all" | ActivityEvent["type"];

/* ═══════════════════════════════════════════════════════════════════
   Utility functions
   ═══════════════════════════════════════════════════════════════════ */

function formatAxisDate(value: string) {
  const [, month, day] = value.split("-");
  if (!month || !day) return value;
  return `${month}/${day}`;
}

function formatLongDate(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric" },
  );
}

function getRangeTotals(series: StatsData["activitySeries"]) {
  return series.reduce(
    (acc, item) => ({
      feedback: acc.feedback + item.feedback,
      votes: acc.votes + item.votes,
      comments: acc.comments + item.comments,
    }),
    { feedback: 0, votes: 0, comments: 0 },
  );
}

function formatRelativeTime(value?: string | null) {
  if (!value) return "No recent activity";
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getUserLabel(user: { name?: string | null; email?: string | null }) {
  return user.name ?? user.email ?? "Unknown";
}

function getUserInitials(user: { name?: string | null; email?: string | null }) {
  const base = user.name ?? user.email ?? "User";
  const trimmed = base.includes("@") ? base.split("@")[0] : base;
  const parts = (trimmed ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]!.slice(0, 1)}${parts[1]!.slice(0, 1)}`.toUpperCase();
  }
  return (trimmed ?? "").slice(0, 2).toUpperCase();
}

/* ═══════════════════════════════════════════════════════════════════
   Animation variants
   ═══════════════════════════════════════════════════════════════════ */

const ease = [0.25, 0.4, 0.25, 1] as const;

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease } },
};

const feedItemVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease } },
};

/* ═══════════════════════════════════════════════════════════════════
   Sub-components
   ═══════════════════════════════════════════════════════════════════ */

/** Smoothly animates an integer value from its previous to current value. */
function AnimatedValue({
  value,
  formatter = numberFormatter,
}: {
  value: number;
  formatter?: Intl.NumberFormat;
}) {
  const [display, setDisplay] = React.useState(0);
  const prev = React.useRef(0);

  React.useEffect(() => {
    const from = prev.current;
    const to = value;
    prev.current = value;
    if (from === to) {
      setDisplay(to);
      return;
    }
    let start: number | null = null;
    let raf: number;
    const duration = 900;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const t = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      setDisplay(Math.round(from + (to - from) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <span className="tabular-nums">{formatter.format(display)}</span>;
}

/** Tiny area sparkline rendered as an inline SVG. */
function Sparkline({ data, color }: { data: number[]; color: string }) {
  const rawId = React.useId();
  const id = rawId.replace(/:/g, "");
  if (data.length < 2) return null;
  const max = Math.max(...data, 1);
  const w = 64;
  const h = 22;
  const pts = data.map((v, i) => ({
    x: (i / (data.length - 1)) * w,
    y: h - (v / max) * h * 0.75 - h * 0.125,
  }));
  const d = pts
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaD = `${d} L${w},${h} L0,${h}Z`;
  return (
    <svg width={w} height={h} className="overflow-visible opacity-80">
      <defs>
        <linearGradient id={`sg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.35} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#sg${id})`} />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Small info-icon tooltip for contextual help on metrics. */
function MetricHint({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="inline-flex cursor-help text-muted-foreground/40 transition-colors hover:text-muted-foreground"
        >
          <span className="sr-only">More info</span>
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
          </svg>
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-[220px]">
        {children}
      </TooltipContent>
    </Tooltip>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Main component
   ═══════════════════════════════════════════════════════════════════ */

export function StatsDashboard({ data }: { data: StatsData }) {
  /* ── State ────────────────────────────────────────────────────── */
  const [platformFilter, setPlatformFilter] = React.useState<string>("all");
  const [range, setRange] = React.useState<RangeKey>("30d");
  const [hiddenSeries, setHiddenSeries] = React.useState<
    Record<string, boolean>
  >({});
  const toggleSeries = React.useCallback((key: string) => {
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);
  const [platformMetric, setPlatformMetric] =
    React.useState<PlatformMetricKey>("feedback");
  const [activityFilter, setActivityFilter] =
    React.useState<ActivityFilter>("all");
  const [activityUserId, setActivityUserId] = React.useState<string>("all");
  const [activityPageSize, setActivityPageSize] = React.useState(12);
  const [activityPage, setActivityPage] = React.useState(1);
  const [focusedUserId, setFocusedUserId] = React.useState<string>(
    () => data.userActivity[0]?.id ?? "",
  );

  /* ── Platform-filtered derived data ──────────────────────────── */
  const selectedPlatform = React.useMemo(
    () =>
      platformFilter !== "all"
        ? data.platformStats.find((p) => p.slug === platformFilter) ?? null
        : null,
    [data.platformStats, platformFilter],
  );

  const activeSeries = React.useMemo(() => {
    if (platformFilter === "all") return data.activitySeries;
    return (
      data.activitySeriesByPlatform[platformFilter] ??
      data.activitySeries.map((d) => ({
        date: d.date,
        feedback: 0,
        votes: 0,
        comments: 0,
      }))
    );
  }, [data.activitySeries, data.activitySeriesByPlatform, platformFilter]);

  const activeStatusData = React.useMemo(() => {
    if (platformFilter === "all") return data.feedbackStatus;
    return (
      data.feedbackStatusByPlatform[platformFilter] ??
      data.feedbackStatus.map((d) => ({ ...d, count: 0 }))
    );
  }, [data.feedbackStatus, data.feedbackStatusByPlatform, platformFilter]);

  const activeTypeData = React.useMemo(() => {
    if (platformFilter === "all") return data.feedbackType;
    return (
      data.feedbackTypeByPlatform[platformFilter] ??
      data.feedbackType.map((d) => ({ ...d, count: 0 }))
    );
  }, [data.feedbackType, data.feedbackTypeByPlatform, platformFilter]);

  const filteredTotals = React.useMemo(() => {
    if (!selectedPlatform) return data.totals;
    return {
      platforms: data.totals.platforms,
      feedback: selectedPlatform.feedbackCount,
      votes: selectedPlatform.voteCount,
      comments: selectedPlatform.commentCount,
      watchers: selectedPlatform.watcherCount,
      users: data.totals.users,
      notifications: data.totals.notifications,
    };
  }, [data.totals, selectedPlatform]);

  const filteredEngagement = React.useMemo(() => {
    if (!selectedPlatform) return data.engagement;
    const fb = selectedPlatform.feedbackCount || 1;
    const statusArr =
      data.feedbackStatusByPlatform[platformFilter] ?? [];
    const resolved = statusArr
      .filter(
        (s) =>
          s.status === "COMPLETED" ||
          s.status === "FIXED" ||
          s.status === "SHIPPED",
      )
      .reduce((sum, s) => sum + s.count, 0);
    return {
      votesPerFeedback: selectedPlatform.voteCount / fb,
      commentsPerFeedback: selectedPlatform.commentCount / fb,
      watchersPerFeedback: selectedPlatform.watcherCount / fb,
      resolutionRate: resolved / fb,
      resolvedCount: resolved,
    };
  }, [
    data.engagement,
    data.feedbackStatusByPlatform,
    selectedPlatform,
    platformFilter,
  ]);

  /* ── Chart configs ───────────────────────────────────────────── */
  const activityConfig: ChartConfig = React.useMemo(
    () => ({
      feedback: { label: "Submissions", color: "var(--chart-1)" },
      votes: { label: "Votes", color: "var(--chart-2)" },
      comments: { label: "Discussions", color: "var(--chart-3)" },
    }),
    [],
  );

  const rangeDays = rangeOptions[range];
  const rangeSeries = React.useMemo(
    () => activeSeries.slice(-rangeDays),
    [activeSeries, rangeDays],
  );
  const rangeTotals = React.useMemo(
    () => getRangeTotals(rangeSeries),
    [rangeSeries],
  );
  const last30Totals = React.useMemo(
    () => getRangeTotals(activeSeries.slice(-30)),
    [activeSeries],
  );

  /* ── Summary card helpers ────────────────────────────────────── */
  const sparklines = React.useMemo(() => {
    const last7 = activeSeries.slice(-7);
    return {
      feedback: last7.map((d) => d.feedback),
      votes: last7.map((d) => d.votes),
      comments: last7.map((d) => d.comments),
    };
  }, [activeSeries]);

  const trends = React.useMemo(() => {
    const curr = activeSeries.slice(-7);
    const prev = activeSeries.slice(-14, -7);
    const sum = (
      arr: typeof curr,
      key: "feedback" | "votes" | "comments",
    ) => arr.reduce((s, d) => s + d[key], 0);
    return {
      feedback: sum(curr, "feedback") - sum(prev, "feedback"),
      votes: sum(curr, "votes") - sum(prev, "votes"),
      comments: sum(curr, "comments") - sum(prev, "comments"),
    };
  }, [activeSeries]);

  const summaryCards = React.useMemo(
    () => [
      {
        title: "Submissions",
        value: filteredTotals.feedback,
        hint: `${compactFormatter.format(last30Totals.feedback)} last 30 days`,
        icon: FileText,
        accent: "bg-chart-1/10 text-chart-1",
        sparkline: sparklines.feedback,
        sparkColor: "var(--chart-1)",
        trend: trends.feedback,
      },
      {
        title: "Votes",
        value: filteredTotals.votes,
        hint: `${compactFormatter.format(last30Totals.votes)} last 30 days`,
        icon: ThumbsUp,
        accent: "bg-chart-2/10 text-chart-2",
        sparkline: sparklines.votes,
        sparkColor: "var(--chart-2)",
        trend: trends.votes,
      },
      {
        title: "Discussions",
        value: filteredTotals.comments,
        hint: `${compactFormatter.format(last30Totals.comments)} last 30 days`,
        icon: MessageSquareText,
        accent: "bg-chart-3/10 text-chart-3",
        sparkline: sparklines.comments,
        sparkColor: "var(--chart-3)",
        trend: trends.comments,
      },
      {
        title: "Watchers",
        value: filteredTotals.watchers,
        hint: `${rateFormatter.format(filteredEngagement.watchersPerFeedback)} per item`,
        icon: Eye,
        accent: "bg-chart-4/10 text-chart-4",
        sparkline: null as number[] | null,
        sparkColor: null as string | null,
        trend: undefined as number | undefined,
      },
      {
        title: "Users",
        value: filteredTotals.users,
        hint: selectedPlatform
          ? `${numberFormatter.format(data.totals.users)} across all platforms`
          : `${numberFormatter.format(data.activeUsers.last30Days)} active 30d`,
        icon: Users,
        accent: "bg-chart-5/10 text-chart-5",
        sparkline: null as number[] | null,
        sparkColor: null as string | null,
        trend: undefined as number | undefined,
      },
      {
        title: "Platforms",
        value: filteredTotals.platforms,
        hint: selectedPlatform
          ? `Viewing ${selectedPlatform.name}`
          : `${data.platformStats.filter((p) => p.feedbackCount > 0).length} with activity`,
        icon: Layers,
        accent: "bg-primary/10 text-primary",
        sparkline: null as number[] | null,
        sparkColor: null as string | null,
        trend: undefined as number | undefined,
      },
    ],
    [
      filteredTotals,
      last30Totals,
      sparklines,
      trends,
      filteredEngagement,
      selectedPlatform,
      data.totals.users,
      data.activeUsers.last30Days,
      data.platformStats,
    ],
  );

  /* ── Activity feed + pagination ──────────────────────────────── */
  const activityUsers = React.useMemo(() => {
    const relevantFeed =
      platformFilter !== "all"
        ? data.activityFeed.filter(
            (e) => e.feedback.platform.slug === platformFilter,
          )
        : data.activityFeed;
    const map = new Map<string, ActivityEvent["user"]>();
    for (const event of relevantFeed) {
      if (!map.has(event.user.id)) map.set(event.user.id, event.user);
    }
    return Array.from(map.values()).sort((a, b) =>
      getUserLabel(a).localeCompare(getUserLabel(b)),
    );
  }, [data.activityFeed, platformFilter]);

  const filteredActivityFeed = React.useMemo(() => {
    return data.activityFeed.filter((event) => {
      if (
        platformFilter !== "all" &&
        event.feedback.platform.slug !== platformFilter
      )
        return false;
      if (activityFilter !== "all" && event.type !== activityFilter)
        return false;
      if (activityUserId !== "all" && event.user.id !== activityUserId)
        return false;
      return true;
    });
  }, [activityFilter, activityUserId, data.activityFeed, platformFilter]);

  React.useEffect(() => {
    setActivityPage(1);
  }, [activityFilter, activityUserId, activityPageSize, platformFilter]);

  const totalActivityItems = filteredActivityFeed.length;
  const totalActivityPages = Math.max(
    1,
    Math.ceil(totalActivityItems / activityPageSize),
  );
  const clampedActivityPage = Math.min(activityPage, totalActivityPages);
  const activitySliceStart = (clampedActivityPage - 1) * activityPageSize;
  const activitySliceEnd = activitySliceStart + activityPageSize;

  React.useEffect(() => {
    if (activityPage !== clampedActivityPage) {
      setActivityPage(clampedActivityPage);
    }
  }, [activityPage, clampedActivityPage]);

  const visibleActivityFeed = React.useMemo(
    () => filteredActivityFeed.slice(activitySliceStart, activitySliceEnd),
    [filteredActivityFeed, activitySliceStart, activitySliceEnd],
  );
  const activityRange = React.useMemo(() => {
    if (!totalActivityItems) return { start: 0, end: 0, total: 0 };
    return {
      start: activitySliceStart + 1,
      end: Math.min(activitySliceEnd, totalActivityItems),
      total: totalActivityItems,
    };
  }, [activitySliceStart, activitySliceEnd, totalActivityItems]);
  const activityPaginationItems = React.useMemo(() => {
    if (totalActivityPages <= 1) return [];
    const pages = [
      1,
      totalActivityPages,
      clampedActivityPage - 1,
      clampedActivityPage,
      clampedActivityPage + 1,
    ].filter((page) => page >= 1 && page <= totalActivityPages);
    const uniquePages = Array.from(new Set(pages)).sort((a, b) => a - b);
    const items: Array<number | "ellipsis"> = [];
    for (const page of uniquePages) {
      const last = items[items.length - 1];
      if (typeof last === "number" && page - last > 1) items.push("ellipsis");
      items.push(page);
    }
    return items;
  }, [clampedActivityPage, totalActivityPages]);
  const isPrevDisabled = clampedActivityPage <= 1;
  const isNextDisabled = clampedActivityPage >= totalActivityPages;

  /* ── User behavior ───────────────────────────────────────────── */
  const focusedUser = React.useMemo(
    () =>
      data.userActivity.find((user) => user.id === focusedUserId) ??
      data.userActivity[0] ??
      null,
    [data.userActivity, focusedUserId],
  );
  const focusedUserFeed = focusedUser?.id
    ? data.activityFeed
        .filter((event) => event.user.id === focusedUser.id)
        .slice(0, 6)
    : [];

  /* ── Chart data ──────────────────────────────────────────────── */
  const statusConfig = React.useMemo(
    () =>
      Object.fromEntries(
        activeStatusData.map((item) => [
          item.status,
          { label: item.label, color: item.color },
        ]),
      ) as ChartConfig,
    [activeStatusData],
  );
  const typeConfig = React.useMemo(
    () =>
      Object.fromEntries(
        activeTypeData.map((item) => [
          item.type,
          { label: item.label, color: item.color },
        ]),
      ) as ChartConfig,
    [activeTypeData],
  );
  const statusData = activeStatusData.filter((item) => item.count > 0);
  const typeData = activeTypeData.filter((item) => item.count > 0);
  const totalStatusCount = statusData.reduce((s, d) => s + d.count, 0);
  const totalTypeCount = typeData.reduce((s, d) => s + d.count, 0);

  const platformMetricInfo = platformMetricMeta[platformMetric];
  const platformChartConfig: ChartConfig = React.useMemo(
    () => ({
      value: {
        label: platformMetricInfo.label,
        color: platformMetricInfo.color,
      },
    }),
    [platformMetricInfo],
  );
  const platformChartData = React.useMemo(() => {
    const metricKey = platformMetricInfo.key;
    return [...data.platformStats]
      .sort((a, b) => b[metricKey] - a[metricKey])
      .slice(0, 6)
      .map((item) => ({
        name: item.name,
        slug: item.slug,
        value: item[metricKey],
      }));
  }, [data.platformStats, platformMetricInfo]);

  const hasActivity = rangeSeries.some(
    (e) => e.feedback > 0 || e.votes > 0 || e.comments > 0,
  );
  const hasPlatformActivity = platformChartData.some((e) => e.value > 0);
  const resolvedRateLabel = `${rateFormatter.format(filteredEngagement.resolutionRate * 100)}%`;

  const activityMeta = {
    feedback: {
      label: "Submitted",
      tone: "bg-chart-1/10 text-chart-1",
      icon: FileText,
    },
    vote: {
      label: "Voted",
      tone: "bg-chart-2/10 text-chart-2",
      icon: ThumbsUp,
    },
    comment: {
      label: "Commented",
      tone: "bg-chart-3/10 text-chart-3",
      icon: MessageSquareText,
    },
    watch: {
      label: "Watching",
      tone: "bg-chart-4/10 text-chart-4",
      icon: Eye,
    },
  } as const;
  const hasUserActivity = data.userActivity.length > 0;

  /* ═════════════════════════════════════════════════════════════════
     JSX
     ═════════════════════════════════════════════════════════════════ */

  return (
    <TooltipProvider delayDuration={300}>
      <div className="space-y-8">
        {/* ── Header ─────────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <BarChart3 className="h-5 w-5 text-primary" />
              </div>
              <h1 className="text-3xl font-bold tracking-tight">Engagement</h1>
            </div>
            <p className="text-muted-foreground">
              Platform utilization, engagement, and feedback momentum.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={platformFilter}
              onValueChange={setPlatformFilter}
            >
              <SelectTrigger className="min-w-[180px]">
                <Filter className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue placeholder="All platforms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All platforms</SelectItem>
                {data.platformStats.map((p) => (
                  <SelectItem key={p.slug} value={p.slug}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Badge variant="secondary">
              Updated {formatLongDate(data.range.end)}
            </Badge>
            <Button asChild variant="secondary" size="sm">
              <Link href="/platforms">View feedback</Link>
            </Button>
            <Button asChild variant="secondary" size="sm">
              <Link href="/admin/platforms">Platforms</Link>
            </Button>
          </div>
        </motion.div>

        {/* ── Summary cards ──────────────────────────────────────── */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={{
            hidden: {},
            visible: { transition: { staggerChildren: 0.07, delayChildren: 0.1 } },
          }}
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {summaryCards.map((card) => (
            <motion.div key={card.title} variants={cardVariants}>
              <Card className="group relative overflow-hidden border-muted/60 transition-all duration-300 hover:border-primary/20 hover:shadow-md hover:shadow-primary/5">
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/[0.03] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {card.title}
                  </CardTitle>
                  <div
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110",
                      card.accent,
                    )}
                  >
                    <card.icon className="h-4 w-4" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-2xl font-bold">
                        <AnimatedValue value={card.value} />
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        {card.trend !== undefined && (
                          <span
                            className={cn(
                              "inline-flex items-center gap-0.5 font-medium",
                              card.trend > 0 &&
                                "text-signal-positive",
                              card.trend < 0 &&
                                "text-signal-negative",
                              card.trend === 0 && "text-muted-foreground",
                            )}
                          >
                            {card.trend > 0 ? (
                              <ArrowUp className="h-3 w-3" />
                            ) : card.trend < 0 ? (
                              <ArrowDown className="h-3 w-3" />
                            ) : (
                              <Minus className="h-3 w-3" />
                            )}
                            {Math.abs(card.trend)}
                          </span>
                        )}
                        <span>{card.hint}</span>
                      </p>
                    </div>
                    {card.sparkline && card.sparkColor && (
                      <Sparkline data={card.sparkline} color={card.sparkColor} />
                    )}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {/* ── Activity chart + Engagement sidebar ────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3, ease }}
          className="grid gap-4 lg:grid-cols-3"
        >
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Activity</CardTitle>
                <CardDescription>
                  Submissions, votes, and discussions over time.
                </CardDescription>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <Tabs
                  value={range}
                  onValueChange={(value) => setRange(value as RangeKey)}
                >
                  <TabsList>
                    <TabsTrigger value="7d">7d</TabsTrigger>
                    <TabsTrigger value="30d">30d</TabsTrigger>
                    <TabsTrigger value="90d">90d</TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="flex flex-wrap justify-end gap-2">
                  <Badge variant="secondary">
                    {compactFormatter.format(rangeTotals.feedback)} submissions
                  </Badge>
                  <Badge variant="secondary">
                    {compactFormatter.format(rangeTotals.votes)} votes
                  </Badge>
                  <Badge variant="secondary">
                    {compactFormatter.format(rangeTotals.comments)} discussions
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {hasActivity ? (
                <ChartContainer
                  config={activityConfig}
                  className="h-[280px] w-full"
                >
                  <AreaChart
                    data={rangeSeries}
                    margin={{ left: 12, right: 12 }}
                  >
                    <defs>
                      <linearGradient
                        id="areaGradFeedback"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--color-feedback)"
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--color-feedback)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="areaGradVotes"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--color-votes)"
                          stopOpacity={0.15}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--color-votes)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="areaGradComments"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--color-comments)"
                          stopOpacity={0.15}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--color-comments)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      dataKey="date"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      tickFormatter={formatAxisDate}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={35}
                    />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          labelFormatter={(value) =>
                            formatLongDate(String(value))
                          }
                        />
                      }
                    />
                    <Area
                      type="linear"
                      dataKey="feedback"
                      hide={hiddenSeries.feedback}
                      stroke="var(--color-feedback)"
                      strokeWidth={2.5}
                      fill="url(#areaGradFeedback)"
                      dot={false}
                      isAnimationActive
                      animationDuration={800}
                    />
                    <Area
                      type="linear"
                      dataKey="votes"
                      hide={hiddenSeries.votes}
                      stroke="var(--color-votes)"
                      strokeWidth={2}
                      fill="url(#areaGradVotes)"
                      dot={false}
                      isAnimationActive
                      animationDuration={800}
                    />
                    <Area
                      type="linear"
                      dataKey="comments"
                      hide={hiddenSeries.comments}
                      stroke="var(--color-comments)"
                      strokeWidth={2}
                      fill="url(#areaGradComments)"
                      dot={false}
                      isAnimationActive
                      animationDuration={800}
                    />
                    <ChartLegend
                      content={
                        <ChartLegendContent
                          hiddenSeries={hiddenSeries}
                          onItemClick={toggleSeries}
                        />
                      }
                    />
                  </AreaChart>
                </ChartContainer>
              ) : (
                <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  No activity in this range yet.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Engagement sidebar */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                Engagement
              </CardTitle>
              <CardDescription>
                Signals of momentum and response.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Votes / submission
                    <MetricHint>Average votes received per feedback submission.</MetricHint>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {rateFormatter.format(filteredEngagement.votesPerFeedback)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    Discussions / submission
                    <MetricHint>Average discussion threads per feedback item.</MetricHint>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {rateFormatter.format(
                      filteredEngagement.commentsPerFeedback,
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Eye className="h-3.5 w-3.5" />
                    Watchers / submission
                    <MetricHint>Average users watching each feedback item for updates.</MetricHint>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {rateFormatter.format(
                      filteredEngagement.watchersPerFeedback,
                    )}
                  </span>
                </div>
              </div>

              {/* Resolution rate with progress bar */}
              <div className="space-y-2.5 rounded-lg bg-muted/40 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Resolution rate
                  </span>
                  <span className="font-semibold tabular-nums">
                    {resolvedRateLabel}
                  </span>
                </div>
                <Progress
                  value={filteredEngagement.resolutionRate * 100}
                  className="h-1.5"
                />
                <p className="text-xs text-muted-foreground">
                  {numberFormatter.format(filteredEngagement.resolvedCount)}{" "}
                  resolved items
                </p>
              </div>

              {/* Active users */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border p-3 text-center">
                  <div className="text-lg font-bold tabular-nums">
                    <AnimatedValue value={data.activeUsers.last7Days} />
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Active 7 days
                  </div>
                </div>
                <div className="rounded-lg border p-3 text-center">
                  <div className="text-lg font-bold tabular-nums">
                    <AnimatedValue value={data.activeUsers.last30Days} />
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Active 30 days
                  </div>
                </div>
              </div>

              {/* Notifications */}
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <Bell className="h-3.5 w-3.5" />
                  Notifications sent
                </span>
                <Badge variant="secondary">
                  {numberFormatter.format(data.totals.notifications)}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Platform bar chart + Distribution donuts ────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45, ease }}
          className="grid gap-4 lg:grid-cols-3"
        >
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Top platforms</CardTitle>
                <CardDescription>
                  Where feedback gathers momentum.
                </CardDescription>
              </div>
              <Tabs
                value={platformMetric}
                onValueChange={(value) =>
                  setPlatformMetric(value as PlatformMetricKey)
                }
              >
                <TabsList>
                  <TabsTrigger value="feedback">Submissions</TabsTrigger>
                  <TabsTrigger value="votes">Votes</TabsTrigger>
                  <TabsTrigger value="comments">Discussions</TabsTrigger>
                  <TabsTrigger value="watchers">Watchers</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>
            <CardContent>
              {hasPlatformActivity ? (
                <ChartContainer
                  config={platformChartConfig}
                  className="h-[260px] w-full"
                >
                  <BarChart
                    data={platformChartData}
                    margin={{ left: 12, right: 12, top: 20 }}
                  >
                    <defs>
                      <linearGradient
                        id="barGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="var(--color-value)"
                          stopOpacity={0.9}
                        />
                        <stop
                          offset="100%"
                          stopColor="var(--color-value)"
                          stopOpacity={0.5}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      dataKey="name"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                      width={35}
                    />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar
                      dataKey="value"
                      fill="url(#barGrad)"
                      radius={[6, 6, 0, 0]}
                      animationDuration={800}
                      animationEasing="ease-out"
                    >
                      <LabelList
                        dataKey="value"
                        position="top"
                        offset={8}
                        className="fill-muted-foreground"
                        fontSize={11}
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              ) : (
                <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  No platform activity yet.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Distribution donuts */}
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Distribution</CardTitle>
              <CardDescription>How feedback is classified.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="status" className="space-y-4">
                <TabsList>
                  <TabsTrigger value="status">Status</TabsTrigger>
                  <TabsTrigger value="type">Type</TabsTrigger>
                </TabsList>
                <TabsContent value="status">
                  {statusData.length ? (
                    <>
                      <ChartContainer
                        config={statusConfig}
                        className="mx-auto aspect-square h-[180px]"
                      >
                        <PieChart>
                          <ChartTooltip
                            content={
                              <ChartTooltipContent nameKey="status" />
                            }
                          />
                          <Pie
                            data={statusData}
                            dataKey="count"
                            nameKey="status"
                            innerRadius={45}
                            outerRadius={70}
                            stroke="transparent"
                            paddingAngle={2}
                            animationDuration={800}
                          >
                            <Label
                              content={({ viewBox }) => {
                                if (
                                  viewBox &&
                                  "cx" in viewBox &&
                                  "cy" in viewBox
                                ) {
                                  return (
                                    <text
                                      x={viewBox.cx}
                                      y={viewBox.cy}
                                      textAnchor="middle"
                                      dominantBaseline="middle"
                                    >
                                      <tspan
                                        x={viewBox.cx}
                                        y={(viewBox.cy ?? 0) - 5}
                                        className="fill-foreground text-lg font-bold"
                                      >
                                        {numberFormatter.format(
                                          totalStatusCount,
                                        )}
                                      </tspan>
                                      <tspan
                                        x={viewBox.cx}
                                        y={(viewBox.cy ?? 0) + 12}
                                        className="fill-muted-foreground text-[10px]"
                                      >
                                        total
                                      </tspan>
                                    </text>
                                  );
                                }
                              }}
                            />
                            {statusData.map((entry) => (
                              <Cell
                                key={entry.status}
                                fill={`var(--color-${entry.status})`}
                              />
                            ))}
                          </Pie>
                        </PieChart>
                      </ChartContainer>
                      <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
                        {statusData.map((entry) => (
                          <div key={entry.status} className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: `var(--color-${entry.status})` }}
                            />
                            <span className="text-muted-foreground">{statusConfig[entry.status]?.label ?? entry.status}</span>
                            <span className="font-medium tabular-nums">{entry.count}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                      No status data yet.
                    </div>
                  )}
                </TabsContent>
                <TabsContent value="type">
                  {typeData.length ? (
                    <>
                      <ChartContainer
                        config={typeConfig}
                        className="mx-auto aspect-square h-[180px]"
                      >
                        <PieChart>
                          <ChartTooltip
                            content={
                              <ChartTooltipContent nameKey="type" />
                            }
                          />
                          <Pie
                            data={typeData}
                            dataKey="count"
                            nameKey="type"
                            innerRadius={45}
                            outerRadius={70}
                            stroke="transparent"
                            paddingAngle={2}
                            animationDuration={800}
                          >
                            <Label
                              content={({ viewBox }) => {
                                if (
                                  viewBox &&
                                  "cx" in viewBox &&
                                  "cy" in viewBox
                                ) {
                                  return (
                                    <text
                                      x={viewBox.cx}
                                      y={viewBox.cy}
                                      textAnchor="middle"
                                      dominantBaseline="middle"
                                    >
                                      <tspan
                                        x={viewBox.cx}
                                        y={(viewBox.cy ?? 0) - 5}
                                        className="fill-foreground text-lg font-bold"
                                      >
                                        {numberFormatter.format(
                                          totalTypeCount,
                                        )}
                                      </tspan>
                                      <tspan
                                        x={viewBox.cx}
                                        y={(viewBox.cy ?? 0) + 12}
                                        className="fill-muted-foreground text-[10px]"
                                      >
                                        total
                                      </tspan>
                                    </text>
                                  );
                                }
                              }}
                            />
                            {typeData.map((entry) => (
                              <Cell
                                key={entry.type}
                                fill={`var(--color-${entry.type})`}
                              />
                            ))}
                          </Pie>
                        </PieChart>
                      </ChartContainer>
                      <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
                        {typeData.map((entry) => (
                          <div key={entry.type} className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: `var(--color-${entry.type})` }}
                            />
                            <span className="text-muted-foreground">{typeConfig[entry.type]?.label ?? entry.type}</span>
                            <span className="font-medium tabular-nums">{entry.count}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                      No type data yet.
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        </motion.div>

        {/* ── Activity feed + User behavior ───────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6, ease }}
          className="grid gap-4 lg:grid-cols-3"
        >
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <CardTitle>Activity feed</CardTitle>
                <CardDescription>
                  Recent submissions, votes, comments, and watchers.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={activityUserId}
                  onValueChange={setActivityUserId}
                >
                  <SelectTrigger size="sm" className="min-w-[160px]">
                    <SelectValue placeholder="All users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All users</SelectItem>
                    {activityUsers.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {getUserLabel(user)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Tabs
                  value={activityFilter}
                  onValueChange={(value) =>
                    setActivityFilter(value as ActivityFilter)
                  }
                >
                  <TabsList>
                    <TabsTrigger value="all">All</TabsTrigger>
                    <TabsTrigger value="feedback">Submissions</TabsTrigger>
                    <TabsTrigger value="vote">Votes</TabsTrigger>
                    <TabsTrigger value="comment">Comments</TabsTrigger>
                    <TabsTrigger value="watch">Watching</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {visibleActivityFeed.length ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        Showing{" "}
                        <span className="font-medium text-foreground">
                          {activityRange.start}-{activityRange.end}
                        </span>{" "}
                        of{" "}
                        <span className="font-medium text-foreground">
                          {activityRange.total}
                        </span>
                      </span>
                      {totalActivityPages > 1 ? (
                        <>
                          <span className="hidden text-muted-foreground/60 sm:inline">
                            &middot;
                          </span>
                          <span className="hidden sm:inline">
                            Page {clampedActivityPage} of{" "}
                            {totalActivityPages}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        Rows
                      </span>
                      <Select
                        value={String(activityPageSize)}
                        onValueChange={(value) =>
                          setActivityPageSize(Number(value))
                        }
                      >
                        <SelectTrigger size="sm" className="w-[90px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="8">8</SelectItem>
                          <SelectItem value="12">12</SelectItem>
                          <SelectItem value="24">24</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Animated feed list */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`feed-${clampedActivityPage}-${activityFilter}-${activityUserId}-${platformFilter}`}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <motion.div
                        variants={{
                          hidden: {},
                          visible: {
                            transition: { staggerChildren: 0.04 },
                          },
                        }}
                        initial="hidden"
                        animate="visible"
                        className="space-y-3"
                      >
                        {visibleActivityFeed.map((event) => {
                          const meta = activityMeta[event.type];
                          const userLabel = getUserLabel(event.user);
                          const Icon = meta.icon;
                          return (
                            <motion.div
                              key={event.id}
                              variants={feedItemVariants}
                              className="flex flex-col gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-start gap-3">
                                <Avatar className="size-9">
                                  <AvatarImage
                                    src={
                                      event.user.image ?? undefined
                                    }
                                    alt={userLabel}
                                  />
                                  <AvatarFallback>
                                    {getUserInitials(event.user)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 text-sm">
                                    <span className="font-medium">
                                      {userLabel}
                                    </span>
                                    <Badge
                                      variant="secondary"
                                      className={meta.tone}
                                    >
                                      <Icon className="h-3 w-3" />
                                      {meta.label}
                                    </Badge>
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    <Link
                                      href={`/admin/feedback/${event.feedback.id}`}
                                      className="line-clamp-1 font-medium text-foreground hover:text-primary"
                                    >
                                      {event.feedback.title}
                                    </Link>
                                    <span className="mx-1 text-muted-foreground/60">
                                      &middot;
                                    </span>
                                    <span>
                                      {event.feedback.platform.name}
                                    </span>
                                  </div>
                                </div>
                              </div>
                              <Badge variant="outline" className="shrink-0" suppressHydrationWarning>
                                {formatRelativeTime(event.createdAt)}
                              </Badge>
                            </motion.div>
                          );
                        })}
                      </motion.div>
                    </motion.div>
                  </AnimatePresence>

                  {totalActivityPages > 1 ? (
                    <Pagination>
                      <PaginationContent className="flex-wrap">
                        <PaginationItem>
                          <PaginationPrevious
                            href="#"
                            aria-disabled={isPrevDisabled}
                            tabIndex={isPrevDisabled ? -1 : 0}
                            className={
                              isPrevDisabled
                                ? "pointer-events-none opacity-50"
                                : undefined
                            }
                            onClick={(e) => {
                              e.preventDefault();
                              if (!isPrevDisabled)
                                setActivityPage(clampedActivityPage - 1);
                            }}
                          />
                        </PaginationItem>
                        {activityPaginationItems.map((item, index) =>
                          item === "ellipsis" ? (
                            <PaginationItem key={`ellipsis-${index}`}>
                              <PaginationEllipsis />
                            </PaginationItem>
                          ) : (
                            <PaginationItem key={item}>
                              <PaginationLink
                                href="#"
                                isActive={item === clampedActivityPage}
                                onClick={(e) => {
                                  e.preventDefault();
                                  setActivityPage(item);
                                }}
                              >
                                {item}
                              </PaginationLink>
                            </PaginationItem>
                          ),
                        )}
                        <PaginationItem>
                          <PaginationNext
                            href="#"
                            aria-disabled={isNextDisabled}
                            tabIndex={isNextDisabled ? -1 : 0}
                            className={
                              isNextDisabled
                                ? "pointer-events-none opacity-50"
                                : undefined
                            }
                            onClick={(e) => {
                              e.preventDefault();
                              if (!isNextDisabled)
                                setActivityPage(clampedActivityPage + 1);
                            }}
                          />
                        </PaginationItem>
                      </PaginationContent>
                    </Pagination>
                  ) : null}
                </>
              ) : (
                <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  No activity matches these filters.
                </div>
              )}
            </CardContent>
          </Card>

          {/* User behavior sidebar */}
          <Card className="self-start overflow-hidden">
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle>User behavior</CardTitle>
                  <CardDescription>
                    Most active contributors in the last{" "}
                    {data.activityWindowDays} days.
                  </CardDescription>
                </div>
                {hasUserActivity ? (
                  <Select
                    value={focusedUserId}
                    onValueChange={setFocusedUserId}
                  >
                    <SelectTrigger size="sm" className="min-w-[150px]">
                      <SelectValue placeholder="Pick a user" />
                    </SelectTrigger>
                    <SelectContent>
                      {data.userActivity.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {getUserLabel(user)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
              </div>
            </CardHeader>
            <CardContent>
              {focusedUser ? (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={focusedUser.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar className="size-10 shrink-0">
                          <AvatarImage
                            src={focusedUser.image ?? undefined}
                            alt={getUserLabel(focusedUser)}
                          />
                          <AvatarFallback>
                            {getUserInitials(focusedUser)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {getUserLabel(focusedUser)}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {focusedUser.email ?? "No email on file"}
                          </div>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        <AnimatedValue
                          value={focusedUser.activityTotal}
                        />{" "}
                        actions
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg border px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          Submissions
                        </div>
                        <div className="text-lg font-semibold tabular-nums">
                          <AnimatedValue
                            value={focusedUser.feedbackCount}
                          />
                        </div>
                      </div>
                      <div className="rounded-lg border px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          Votes
                        </div>
                        <div className="text-lg font-semibold tabular-nums">
                          <AnimatedValue
                            value={focusedUser.voteCount}
                          />
                        </div>
                      </div>
                      <div className="rounded-lg border px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          Comments
                        </div>
                        <div className="text-lg font-semibold tabular-nums">
                          <AnimatedValue
                            value={focusedUser.commentCount}
                          />
                        </div>
                      </div>
                      <div className="rounded-lg border px-3 py-2">
                        <div className="text-xs text-muted-foreground">
                          Watching
                        </div>
                        <div className="text-lg font-semibold tabular-nums">
                          <AnimatedValue
                            value={focusedUser.watchCount}
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Last active</span>
                      <Badge variant="outline" suppressHydrationWarning>
                        {formatRelativeTime(focusedUser.lastActiveAt)}
                      </Badge>
                    </div>
                    <div className="max-h-[240px] space-y-2 overflow-y-auto">
                      {focusedUserFeed.length ? (
                        focusedUserFeed.map((event) => {
                          const meta = activityMeta[event.type];
                          const Icon = meta.icon;
                          return (
                            <div
                              key={event.id}
                              className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs transition-colors hover:bg-muted/40"
                            >
                              <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
                                <Icon className="h-3 w-3 shrink-0" />
                                <span className="shrink-0 text-foreground">
                                  {meta.label}
                                </span>
                                <Link
                                  href={`/admin/feedback/${event.feedback.id}`}
                                  className="truncate text-foreground hover:text-primary"
                                >
                                  {event.feedback.title}
                                </Link>
                              </div>
                              <span className="shrink-0" suppressHydrationWarning>
                                {formatRelativeTime(event.createdAt)}
                              </span>
                            </div>
                          );
                        })
                      ) : (
                        <div className="flex h-[120px] items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                          No recent activity for this user.
                        </div>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="flex h-[320px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                  No user activity yet.
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </TooltipProvider>
  );
}
