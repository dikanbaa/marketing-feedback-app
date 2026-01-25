import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { StatsDashboard, type StatsData } from "./stats-dashboard";

export const dynamic = "force-dynamic";

const RANGE_DAYS = 90;

const STATUS_META = [
  { key: "NEW", label: "New", color: "var(--status-new)" },
  { key: "UNDER_REVIEW", label: "Under review", color: "var(--status-review)" },
  { key: "PLANNED", label: "Planned", color: "var(--status-planned)" },
  { key: "IN_PROGRESS", label: "In progress", color: "var(--status-progress)" },
  { key: "COMPLETED", label: "Completed", color: "var(--status-completed)" },
  { key: "FIXED", label: "Fixed", color: "var(--status-fixed)" },
  { key: "SHIPPED", label: "Shipped", color: "var(--status-shipped)" },
  { key: "DECLINED", label: "Declined", color: "var(--status-declined)" },
] as const;

const TYPE_META = [
  { key: "FEATURE", label: "Feature", color: "var(--type-feature)" },
  { key: "IMPROVEMENT", label: "Improvement", color: "var(--type-improvement)" },
  { key: "BUG", label: "Bug", color: "var(--type-bug)" },
  { key: "OTHER", label: "Other", color: "var(--type-other)" },
] as const;

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildDateRange(start: Date, days: number) {
  const dates: string[] = [];
  for (let i = 0; i < days; i += 1) {
    const current = new Date(start);
    current.setDate(start.getDate() + i);
    dates.push(toDateKey(current));
  }
  return dates;
}

export default async function AdminStatsPage() {
  await requireAdmin();

  const endDate = new Date();
  endDate.setHours(0, 0, 0, 0);
  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - (RANGE_DAYS - 1));

  const [
    platformCount,
    feedbackCount,
    voteCount,
    commentCount,
    watcherCount,
    userCount,
    notificationCount,
    statusCounts,
    typeCounts,
    platforms,
    feedbackEngagement,
    feedbackEvents,
    voteEvents,
    commentEvents,
  ] = await Promise.all([
    prisma.platform.count(),
    prisma.feedback.count(),
    prisma.vote.count(),
    prisma.comment.count(),
    prisma.feedbackWatcher.count(),
    prisma.user.count(),
    prisma.notification.count(),
    prisma.feedback.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.feedback.groupBy({
      by: ["type"],
      _count: { _all: true },
    }),
    prisma.platform.findMany({
      select: { id: true, name: true, slug: true },
    }),
    prisma.feedback.findMany({
      select: {
        platformId: true,
        _count: { select: { votes: true, comments: true, watchers: true } },
      },
    }),
    prisma.feedback.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, authorId: true },
    }),
    prisma.vote.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, userId: true },
    }),
    prisma.comment.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, userId: true },
    }),
  ]);

  const dateKeys = buildDateRange(startDate, RANGE_DAYS);
  const activityMap = new Map(
    dateKeys.map((date) => [date, { date, feedback: 0, votes: 0, comments: 0 }])
  );

  for (const event of feedbackEvents) {
    const key = toDateKey(event.createdAt);
    const entry = activityMap.get(key);
    if (entry) entry.feedback += 1;
  }

  for (const event of voteEvents) {
    const key = toDateKey(event.createdAt);
    const entry = activityMap.get(key);
    if (entry) entry.votes += 1;
  }

  for (const event of commentEvents) {
    const key = toDateKey(event.createdAt);
    const entry = activityMap.get(key);
    if (entry) entry.comments += 1;
  }

  const activitySeries = dateKeys.map((date) => activityMap.get(date)!);

  const active7Start = new Date(endDate);
  active7Start.setDate(endDate.getDate() - 6);
  const active30Start = new Date(endDate);
  active30Start.setDate(endDate.getDate() - 29);
  const active7 = new Set<string>();
  const active30 = new Set<string>();

  for (const event of feedbackEvents) {
    if (event.createdAt >= active7Start) active7.add(event.authorId);
    if (event.createdAt >= active30Start) active30.add(event.authorId);
  }

  for (const event of voteEvents) {
    if (event.createdAt >= active7Start) active7.add(event.userId);
    if (event.createdAt >= active30Start) active30.add(event.userId);
  }

  for (const event of commentEvents) {
    if (event.createdAt >= active7Start) active7.add(event.userId);
    if (event.createdAt >= active30Start) active30.add(event.userId);
  }

  const platformMap = new Map(
    platforms.map((platform) => [
      platform.id,
      {
        id: platform.id,
        name: platform.name,
        slug: platform.slug,
        feedbackCount: 0,
        voteCount: 0,
        commentCount: 0,
        watcherCount: 0,
      },
    ])
  );

  for (const item of feedbackEngagement) {
    const target = platformMap.get(item.platformId);
    if (!target) continue;
    target.feedbackCount += 1;
    target.voteCount += item._count.votes;
    target.commentCount += item._count.comments;
    target.watcherCount += item._count.watchers;
  }

  const platformStats = Array.from(platformMap.values()).sort(
    (a, b) => b.feedbackCount - a.feedbackCount
  );

  const statusCountMap = new Map(
    statusCounts.map((entry) => [entry.status, entry._count._all])
  );

  const typeCountMap = new Map(
    typeCounts.map((entry) => [entry.type, entry._count._all])
  );

  const feedbackStatus = STATUS_META.map((item) => ({
    status: item.key,
    label: item.label,
    color: item.color,
    count: statusCountMap.get(item.key) ?? 0,
  }));

  const feedbackType = TYPE_META.map((item) => ({
    type: item.key,
    label: item.label,
    color: item.color,
    count: typeCountMap.get(item.key) ?? 0,
  }));

  const resolvedCount =
    (statusCountMap.get("COMPLETED") ?? 0) +
    (statusCountMap.get("FIXED") ?? 0) +
    (statusCountMap.get("SHIPPED") ?? 0);

  const data: StatsData = {
    totals: {
      platforms: platformCount,
      feedback: feedbackCount,
      votes: voteCount,
      comments: commentCount,
      watchers: watcherCount,
      users: userCount,
      notifications: notificationCount,
    },
    engagement: {
      votesPerFeedback: feedbackCount ? voteCount / feedbackCount : 0,
      commentsPerFeedback: feedbackCount ? commentCount / feedbackCount : 0,
      watchersPerFeedback: feedbackCount ? watcherCount / feedbackCount : 0,
      resolutionRate: feedbackCount ? resolvedCount / feedbackCount : 0,
      resolvedCount,
    },
    activeUsers: {
      last7Days: active7.size,
      last30Days: active30.size,
    },
    feedbackStatus,
    feedbackType,
    platformStats,
    activitySeries,
    range: {
      days: RANGE_DAYS,
      start: dateKeys[0],
      end: dateKeys[dateKeys.length - 1],
    },
  };

  return <StatsDashboard data={data} />;
}
