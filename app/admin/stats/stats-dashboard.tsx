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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

export function StatsDashboard({ data }: { data: StatsData }) {
  const [range, setRange] = React.useState<RangeKey>("30d");
  const [platformMetric, setPlatformMetric] =
    React.useState<PlatformMetricKey>("feedback");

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
    </div>
  );
}
