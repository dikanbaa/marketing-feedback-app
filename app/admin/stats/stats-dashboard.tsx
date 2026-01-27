"use client";

import * as React from "react";
import Link from "next/link";
import {
  BarChart3,
  Eye,
  FileText,
  Layers,
  MessageSquareText,
  ThumbsUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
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
    user: { id: string; name: string | null; email: string | null; image: string | null };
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
};

const numberFormatter = new Intl.NumberFormat("en-US");
const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const rateFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

const rangeOptions = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
} as const;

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

function formatAxisDate(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return `${month}/${day}`;
}

function formatLongDate(value: string) {
  const [year, month, day] = value.split("-");
  if (!year || !month || !day) return value;
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric",
    }
  );
}

function getRangeTotals(series: StatsData["activitySeries"]) {
  return series.reduce(
    (acc, item) => ({
      feedback: acc.feedback + item.feedback,
      votes: acc.votes + item.votes,
      comments: acc.comments + item.comments,
    }),
    { feedback: 0, votes: 0, comments: 0 }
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
  const parts = trimmed.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function StatsDashboard({ data }: { data: StatsData }) {
  const [range, setRange] = React.useState<RangeKey>("30d");
  const [platformMetric, setPlatformMetric] =
    React.useState<PlatformMetricKey>("feedback");
  const [activityFilter, setActivityFilter] = React.useState<ActivityFilter>("all");
  const [activityUserId, setActivityUserId] = React.useState<string>("all");
  const [activityPageSize, setActivityPageSize] = React.useState(12);
  const [activityPage, setActivityPage] = React.useState(1);
  const [focusedUserId, setFocusedUserId] = React.useState<string>(
    () => data.userActivity[0]?.id ?? ""
  );

  const activityConfig: ChartConfig = React.useMemo(
    () => ({
      feedback: { label: "Submissions", color: "var(--chart-1)" },
      votes: { label: "Votes", color: "var(--chart-2)" },
      comments: { label: "Discussions", color: "var(--chart-3)" },
    }),
    []
  );

  const rangeDays = rangeOptions[range];
  const rangeSeries = React.useMemo(
    () => data.activitySeries.slice(-rangeDays),
    [data.activitySeries, rangeDays]
  );
  const rangeTotals = React.useMemo(() => getRangeTotals(rangeSeries), [rangeSeries]);
  const last30Totals = React.useMemo(
    () => getRangeTotals(data.activitySeries.slice(-30)),
    [data.activitySeries]
  );
  const activityUsers = React.useMemo(() => {
    const map = new Map<string, ActivityEvent["user"]>();
    for (const event of data.activityFeed) {
      if (!map.has(event.user.id)) {
        map.set(event.user.id, event.user);
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      getUserLabel(a).localeCompare(getUserLabel(b))
    );
  }, [data.activityFeed]);
  const filteredActivityFeed = React.useMemo(() => {
    return data.activityFeed.filter((event) => {
      if (activityFilter !== "all" && event.type !== activityFilter) return false;
      if (activityUserId !== "all" && event.user.id !== activityUserId) return false;
      return true;
    });
  }, [activityFilter, activityUserId, data.activityFeed]);

  React.useEffect(() => {
    setActivityPage(1);
  }, [activityFilter, activityUserId, activityPageSize]);

  const totalActivityItems = filteredActivityFeed.length;
  const totalActivityPages = Math.max(
    1,
    Math.ceil(totalActivityItems / activityPageSize)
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
    [filteredActivityFeed, activitySliceStart, activitySliceEnd]
  );
  const activityRange = React.useMemo(() => {
    if (!totalActivityItems) {
      return { start: 0, end: 0, total: 0 };
    }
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
      if (typeof last === "number" && page - last > 1) {
        items.push("ellipsis");
      }
      items.push(page);
    }
    return items;
  }, [clampedActivityPage, totalActivityPages]);
  const isPrevDisabled = clampedActivityPage <= 1;
  const isNextDisabled = clampedActivityPage >= totalActivityPages;
  const focusedUser = React.useMemo(
    () =>
      data.userActivity.find((user) => user.id === focusedUserId) ??
      data.userActivity[0] ??
      null,
    [data.userActivity, focusedUserId]
  );
  const focusedUserFeed = React.useMemo(() => {
    if (!focusedUser?.id) return [];
    return data.activityFeed
      .filter((event) => event.user.id === focusedUser.id)
      .slice(0, 6);
  }, [data.activityFeed, focusedUser?.id]);

  const summaryCards = [
    {
      title: "Submissions",
      value: numberFormatter.format(data.totals.feedback),
      hint: `${compactFormatter.format(last30Totals.feedback)} last 30 days`,
      icon: FileText,
      accent: "bg-chart-1/10 text-chart-1",
    },
    {
      title: "Votes",
      value: numberFormatter.format(data.totals.votes),
      hint: `${compactFormatter.format(last30Totals.votes)} last 30 days`,
      icon: ThumbsUp,
      accent: "bg-chart-2/10 text-chart-2",
    },
    {
      title: "Discussions",
      value: numberFormatter.format(data.totals.comments),
      hint: `${compactFormatter.format(last30Totals.comments)} last 30 days`,
      icon: MessageSquareText,
      accent: "bg-chart-3/10 text-chart-3",
    },
    {
      title: "Watchers",
      value: numberFormatter.format(data.totals.watchers),
      hint: `${rateFormatter.format(data.engagement.watchersPerFeedback)} per item`,
      icon: Eye,
      accent: "bg-chart-4/10 text-chart-4",
    },
    {
      title: "Users",
      value: numberFormatter.format(data.totals.users),
      hint: `${numberFormatter.format(data.activeUsers.last30Days)} active 30d`,
      icon: Users,
      accent: "bg-chart-5/10 text-chart-5",
    },
    {
      title: "Platforms",
      value: numberFormatter.format(data.totals.platforms),
      hint: `${data.platformStats.filter((p) => p.feedbackCount > 0).length} with activity`,
      icon: Layers,
      accent: "bg-primary/10 text-primary",
    },
  ];

  const statusConfig = React.useMemo(
    () =>
      Object.fromEntries(
        data.feedbackStatus.map((item) => [
          item.status,
          { label: item.label, color: item.color },
        ])
      ) as ChartConfig,
    [data.feedbackStatus]
  );

  const typeConfig = React.useMemo(
    () =>
      Object.fromEntries(
        data.feedbackType.map((item) => [
          item.type,
          { label: item.label, color: item.color },
        ])
      ) as ChartConfig,
    [data.feedbackType]
  );

  const statusData = data.feedbackStatus.filter((item) => item.count > 0);
  const typeData = data.feedbackType.filter((item) => item.count > 0);

  const platformMetricInfo = platformMetricMeta[platformMetric];
  const platformChartConfig: ChartConfig = React.useMemo(
    () => ({
      value: { label: platformMetricInfo.label, color: platformMetricInfo.color },
    }),
    [platformMetricInfo]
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
    (entry) => entry.feedback > 0 || entry.votes > 0 || entry.comments > 0
  );
  const hasPlatformActivity = platformChartData.some((entry) => entry.value > 0);
  const resolvedRateLabel = `${rateFormatter.format(
    data.engagement.resolutionRate * 100
  )}%`;
  const activityMeta = {
    feedback: { label: "Submitted", tone: "bg-chart-1/10 text-chart-1", icon: FileText },
    vote: { label: "Voted", tone: "bg-chart-2/10 text-chart-2", icon: ThumbsUp },
    comment: { label: "Commented", tone: "bg-chart-3/10 text-chart-3", icon: MessageSquareText },
    watch: { label: "Watching", tone: "bg-chart-4/10 text-chart-4", icon: Eye },
  } as const;
  const hasUserActivity = data.userActivity.length > 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
              <BarChart3 className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-3xl font-bold tracking-tight">Stats</h1>
          </div>
          <p className="text-muted-foreground">
            Platform utilization, engagement, and feedback momentum.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            Updated {formatLongDate(data.range.end)}
          </Badge>
          <Button asChild variant="secondary">
            <Link href="/admin/feedback">View feedback</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/admin/platforms">View platforms</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {summaryCards.map((card) => (
          <Card key={card.title} className="border-muted/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.accent}`}
              >
                <card.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="text-2xl font-semibold tabular-nums">
                {card.value}
              </div>
              <p className="text-xs text-muted-foreground">{card.hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Activity</CardTitle>
              <CardDescription>
                Submissions, votes, and discussions over time.
              </CardDescription>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              <Tabs value={range} onValueChange={(value) => setRange(value as RangeKey)}>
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
              <ChartContainer config={activityConfig} className="h-[280px] w-full">
                <LineChart data={rangeSeries} margin={{ left: 12, right: 12 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    tickFormatter={formatAxisDate}
                  />
                  <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(value) => formatLongDate(String(value))}
                      />
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="feedback"
                    stroke="var(--color-feedback)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="votes"
                    stroke="var(--color-votes)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="comments"
                    stroke="var(--color-comments)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                </LineChart>
              </ChartContainer>
            ) : (
              <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                No activity in this range yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Engagement</CardTitle>
            <CardDescription>Signals of momentum and response.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Votes per submission
              </span>
              <Badge variant="secondary">
                {rateFormatter.format(data.engagement.votesPerFeedback)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Discussions per submission
              </span>
              <Badge variant="secondary">
                {rateFormatter.format(data.engagement.commentsPerFeedback)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Watchers per submission
              </span>
              <Badge variant="secondary">
                {rateFormatter.format(data.engagement.watchersPerFeedback)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Resolved items</span>
              <Badge variant="secondary">
                {numberFormatter.format(data.engagement.resolvedCount)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Resolution rate</span>
              <Badge variant="secondary">{resolvedRateLabel}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Notifications</span>
              <Badge variant="secondary">
                {numberFormatter.format(data.totals.notifications)}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Active users</span>
              <div className="flex gap-2">
                <Badge variant="outline">
                  7d {numberFormatter.format(data.activeUsers.last7Days)}
                </Badge>
                <Badge variant="outline">
                  30d {numberFormatter.format(data.activeUsers.last30Days)}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Top platforms</CardTitle>
              <CardDescription>Where feedback gathers momentum.</CardDescription>
            </div>
            <Tabs
              value={platformMetric}
              onValueChange={(value) => setPlatformMetric(value as PlatformMetricKey)}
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
              <ChartContainer config={platformChartConfig} className="h-[260px] w-full">
                <BarChart data={platformChartData} margin={{ left: 12, right: 12 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis tickLine={false} axisLine={false} tickMargin={8} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="value"
                    fill="var(--color-value)"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            ) : (
              <div className="flex h-[260px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                No platform activity yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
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
                  <ChartContainer config={statusConfig} className="h-[240px] w-full">
                    <PieChart>
                      <ChartTooltip
                        content={<ChartTooltipContent nameKey="status" />}
                      />
                      <Pie
                        data={statusData}
                        dataKey="count"
                        nameKey="status"
                        innerRadius={60}
                        outerRadius={90}
                        stroke="transparent"
                      >
                        {statusData.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={`var(--color-${entry.status})`}
                          />
                        ))}
                      </Pie>
                      <ChartLegend content={<ChartLegendContent nameKey="status" />} />
                    </PieChart>
                  </ChartContainer>
                ) : (
                  <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                    No status data yet.
                  </div>
                )}
              </TabsContent>
              <TabsContent value="type">
                {typeData.length ? (
                  <ChartContainer config={typeConfig} className="h-[240px] w-full">
                    <PieChart>
                      <ChartTooltip content={<ChartTooltipContent nameKey="type" />} />
                      <Pie
                        data={typeData}
                        dataKey="count"
                        nameKey="type"
                        innerRadius={60}
                        outerRadius={90}
                        stroke="transparent"
                      >
                        {typeData.map((entry) => (
                          <Cell
                            key={entry.type}
                            fill={`var(--color-${entry.type})`}
                          />
                        ))}
                      </Pie>
                      <ChartLegend content={<ChartLegendContent nameKey="type" />} />
                    </PieChart>
                  </ChartContainer>
                ) : (
                  <div className="flex h-[240px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                    No type data yet.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Activity feed</CardTitle>
              <CardDescription>
                Recent submissions, votes, comments, and watchers.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={activityUserId} onValueChange={setActivityUserId}>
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
                onValueChange={(value) => setActivityFilter(value as ActivityFilter)}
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
                        <span className="hidden sm:inline text-muted-foreground/60">
                          •
                        </span>
                        <span className="hidden sm:inline">
                          Page {clampedActivityPage} of {totalActivityPages}
                        </span>
                      </>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Rows</span>
                    <Select
                      value={String(activityPageSize)}
                      onValueChange={(value) => setActivityPageSize(Number(value))}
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
                <div className="space-y-3">
                  {visibleActivityFeed.map((event) => {
                    const meta = activityMeta[event.type];
                    const userLabel = getUserLabel(event.user);
                    const Icon = meta.icon;
                    return (
                      <div
                        key={event.id}
                        className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <Avatar className="size-9">
                            <AvatarImage
                              src={event.user.image ?? undefined}
                              alt={userLabel}
                            />
                            <AvatarFallback>
                              {getUserInitials(event.user)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-medium">{userLabel}</span>
                              <Badge variant="secondary" className={meta.tone}>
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
                                •
                              </span>
                              <span>{event.feedback.platform.name}</span>
                            </div>
                          </div>
                        </div>
                        <Badge variant="outline">
                          {formatRelativeTime(event.createdAt)}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
                {totalActivityPages > 1 ? (
                  <Pagination>
                    <PaginationContent className="flex-wrap">
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          aria-disabled={isPrevDisabled}
                          tabIndex={isPrevDisabled ? -1 : 0}
                          className={
                            isPrevDisabled ? "pointer-events-none opacity-50" : undefined
                          }
                          onClick={(event) => {
                            event.preventDefault();
                            if (!isPrevDisabled) {
                              setActivityPage(clampedActivityPage - 1);
                            }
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
                              onClick={(event) => {
                                event.preventDefault();
                                setActivityPage(item);
                              }}
                            >
                              {item}
                            </PaginationLink>
                          </PaginationItem>
                        )
                      )}
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          aria-disabled={isNextDisabled}
                          tabIndex={isNextDisabled ? -1 : 0}
                          className={
                            isNextDisabled ? "pointer-events-none opacity-50" : undefined
                          }
                          onClick={(event) => {
                            event.preventDefault();
                            if (!isNextDisabled) {
                              setActivityPage(clampedActivityPage + 1);
                            }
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

        <Card>
          <CardHeader className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle>User behavior</CardTitle>
                <CardDescription>
                  Most active contributors in the last {data.activityWindowDays} days.
                </CardDescription>
              </div>
              {hasUserActivity ? (
                <Select value={focusedUserId} onValueChange={setFocusedUserId}>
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
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-10">
                      <AvatarImage
                        src={focusedUser.image ?? undefined}
                        alt={getUserLabel(focusedUser)}
                      />
                      <AvatarFallback>
                        {getUserInitials(focusedUser)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="text-sm font-semibold">
                        {getUserLabel(focusedUser)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {focusedUser.email ?? "No email on file"}
                      </div>
                    </div>
                  </div>
                  <Badge variant="secondary">
                    {numberFormatter.format(focusedUser.activityTotal)} actions
                  </Badge>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border px-3 py-2">
                    <div className="text-xs text-muted-foreground">Submissions</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {numberFormatter.format(focusedUser.feedbackCount)}
                    </div>
                  </div>
                  <div className="rounded-lg border px-3 py-2">
                    <div className="text-xs text-muted-foreground">Votes</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {numberFormatter.format(focusedUser.voteCount)}
                    </div>
                  </div>
                  <div className="rounded-lg border px-3 py-2">
                    <div className="text-xs text-muted-foreground">Comments</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {numberFormatter.format(focusedUser.commentCount)}
                    </div>
                  </div>
                  <div className="rounded-lg border px-3 py-2">
                    <div className="text-xs text-muted-foreground">Watching</div>
                    <div className="text-lg font-semibold tabular-nums">
                      {numberFormatter.format(focusedUser.watchCount)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Last active</span>
                  <Badge variant="outline">
                    {formatRelativeTime(focusedUser.lastActiveAt)}
                  </Badge>
                </div>
                <div className="space-y-2">
                  {focusedUserFeed.length ? (
                    focusedUserFeed.map((event) => {
                      const meta = activityMeta[event.type];
                      const Icon = meta.icon;
                      return (
                        <div
                          key={event.id}
                          className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Icon className="h-3 w-3" />
                            <span className="text-foreground">{meta.label}</span>
                            <Link
                              href={`/admin/feedback/${event.feedback.id}`}
                              className="line-clamp-1 text-foreground hover:text-primary"
                            >
                              {event.feedback.title}
                            </Link>
                          </div>
                          <span>{formatRelativeTime(event.createdAt)}</span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex h-[120px] items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                      No recent activity for this user.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex h-[320px] items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
                No user activity yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
