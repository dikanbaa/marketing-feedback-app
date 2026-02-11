import { requireAdmin } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { StatsDashboard, type StatsData } from "./stats-dashboard";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Stats",
};

const RANGE_DAYS = 90;
const ACTIVITY_FEED_LIMIT = 120;
const ACTIVITY_EVENT_LIMIT = 60;
const USER_ACTIVITY_DAYS = 30;

const STATUS_META = [
  { key: "NEW", label: "New", color: "var(--status-new)" },
  { key: "UNDER_REVIEW", label: "Under review", color: "var(--status-review)" },
  { key: "PLANNED", label: "Planned", color: "var(--status-planned)" },
  { key: "IN_PROGRESS", label: "In progress", color: "var(--status-progress)" },
  { key: "COMPLETED", label: "Completed", color: "var(--status-completed)" },
  { key: "FIXED", label: "Fixed", color: "var(--status-fixed)" },
  { key: "SHIPPED", label: "Shipped", color: "var(--status-shipped)" },
  { key: "DECLINED", label: "Will Not Implement", color: "var(--status-declined)" },
  { key: "NOT_A_BUG", label: "Expected Behavior", color: "var(--status-not-a-bug)" },
] as const;

const TYPE_META = [
  { key: "FEATURE", label: "Feature", color: "var(--type-feature)" },
  { key: "IMPROVEMENT", label: "Improvement", color: "var(--type-improvement)" },
  { key: "BUG", label: "Bug", color: "var(--type-bug)" },
  { key: "SUCCESS", label: "Success", color: "var(--type-success)" },
  { key: "OTHER", label: "Other", color: "var(--type-other)" },
] as const;

type ActivityEvent = StatsData["activityFeed"][number];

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
  const activityStartDate = new Date(endDate);
  activityStartDate.setDate(endDate.getDate() - (USER_ACTIVITY_DAYS - 1));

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
    recentFeedback,
    recentVotes,
    recentComments,
    recentWatchers,
    userFeedbackCounts,
    userVoteCounts,
    userCommentCounts,
    userWatchCounts,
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
        status: true,
        type: true,
        _count: { select: { votes: true, comments: true, watchers: true } },
      },
    }),
    prisma.feedback.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, authorId: true, platformId: true },
    }),
    prisma.vote.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, userId: true, feedback: { select: { platformId: true } } },
    }),
    prisma.comment.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true, userId: true, feedback: { select: { platformId: true } } },
    }),
    prisma.feedback.findMany({
      where: { createdAt: { gte: activityStartDate } },
      select: {
        id: true,
        title: true,
        createdAt: true,
        author: { select: { id: true, name: true, email: true, image: true } },
        platform: { select: { name: true, slug: true } },
      },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_EVENT_LIMIT,
    }),
    prisma.vote.findMany({
      where: { createdAt: { gte: activityStartDate } },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
        feedback: {
          select: { id: true, title: true, platform: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_EVENT_LIMIT,
    }),
    prisma.comment.findMany({
      where: { createdAt: { gte: activityStartDate } },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
        feedback: {
          select: { id: true, title: true, platform: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_EVENT_LIMIT,
    }),
    prisma.feedbackWatcher.findMany({
      where: { createdAt: { gte: activityStartDate } },
      select: {
        id: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true, image: true } },
        feedback: {
          select: { id: true, title: true, platform: { select: { name: true, slug: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_EVENT_LIMIT,
    }),
    prisma.feedback.groupBy({
      by: ["authorId"],
      where: { createdAt: { gte: activityStartDate } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.vote.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: activityStartDate } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.comment.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: activityStartDate } },
      _count: { _all: true },
      _max: { createdAt: true },
    }),
    prisma.feedbackWatcher.groupBy({
      by: ["userId"],
      where: { createdAt: { gte: activityStartDate } },
      _count: { _all: true },
      _max: { createdAt: true },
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

  // ── Per-platform data for client-side filtering ──────────────────
  const platformIdToSlug = new Map(platforms.map((p) => [p.id, p.slug]));

  const platformSeriesMaps = new Map<
    string,
    Map<string, { date: string; feedback: number; votes: number; comments: number }>
  >();
  for (const platform of platforms) {
    platformSeriesMaps.set(
      platform.slug,
      new Map(dateKeys.map((d) => [d, { date: d, feedback: 0, votes: 0, comments: 0 }]))
    );
  }
  for (const event of feedbackEvents) {
    const slug = platformIdToSlug.get(event.platformId);
    if (slug) {
      const entry = platformSeriesMaps.get(slug)?.get(toDateKey(event.createdAt));
      if (entry) entry.feedback += 1;
    }
  }
  for (const event of voteEvents) {
    const slug = platformIdToSlug.get(event.feedback.platformId);
    if (slug) {
      const entry = platformSeriesMaps.get(slug)?.get(toDateKey(event.createdAt));
      if (entry) entry.votes += 1;
    }
  }
  for (const event of commentEvents) {
    const slug = platformIdToSlug.get(event.feedback.platformId);
    if (slug) {
      const entry = platformSeriesMaps.get(slug)?.get(toDateKey(event.createdAt));
      if (entry) entry.comments += 1;
    }
  }
  const activitySeriesByPlatform: Record<string, typeof activitySeries> = {};
  for (const [slug, seriesMap] of platformSeriesMaps) {
    activitySeriesByPlatform[slug] = dateKeys.map((d) => seriesMap.get(d)!);
  }

  // Per-platform status & type distributions
  const pStatusMap = new Map<string, Map<string, number>>();
  const pTypeMap = new Map<string, Map<string, number>>();
  for (const item of feedbackEngagement) {
    const slug = platformIdToSlug.get(item.platformId);
    if (!slug) continue;
    if (!pStatusMap.has(slug)) pStatusMap.set(slug, new Map());
    const sm = pStatusMap.get(slug)!;
    sm.set(item.status, (sm.get(item.status) ?? 0) + 1);
    if (!pTypeMap.has(slug)) pTypeMap.set(slug, new Map());
    const tm = pTypeMap.get(slug)!;
    tm.set(item.type, (tm.get(item.type) ?? 0) + 1);
  }
  const feedbackStatusByPlatform: Record<string, typeof feedbackStatus> = {};
  for (const [slug, countMap] of pStatusMap) {
    feedbackStatusByPlatform[slug] = STATUS_META.map((m) => ({
      status: m.key,
      label: m.label,
      color: m.color,
      count: countMap.get(m.key) ?? 0,
    }));
  }
  const feedbackTypeByPlatform: Record<string, typeof feedbackType> = {};
  for (const [slug, countMap] of pTypeMap) {
    feedbackTypeByPlatform[slug] = TYPE_META.map((m) => ({
      type: m.key,
      label: m.label,
      color: m.color,
      count: countMap.get(m.key) ?? 0,
    }));
  }

  const activityFeed: StatsData["activityFeed"] = [
    ...recentFeedback.map((item): ActivityEvent => ({
      id: `feedback-${item.id}`,
      type: "feedback",
      createdAt: item.createdAt.toISOString(),
      user: item.author,
      feedback: { id: item.id, title: item.title, platform: item.platform },
    })),
    ...recentVotes.map((item): ActivityEvent => ({
      id: `vote-${item.id}`,
      type: "vote",
      createdAt: item.createdAt.toISOString(),
      user: item.user,
      feedback: {
        id: item.feedback.id,
        title: item.feedback.title,
        platform: item.feedback.platform,
      },
    })),
    ...recentComments.map((item): ActivityEvent => ({
      id: `comment-${item.id}`,
      type: "comment",
      createdAt: item.createdAt.toISOString(),
      user: item.user,
      feedback: {
        id: item.feedback.id,
        title: item.feedback.title,
        platform: item.feedback.platform,
      },
    })),
    ...recentWatchers.map((item): ActivityEvent => ({
      id: `watch-${item.id}`,
      type: "watch",
      createdAt: item.createdAt.toISOString(),
      user: item.user,
      feedback: {
        id: item.feedback.id,
        title: item.feedback.title,
        platform: item.feedback.platform,
      },
    })),
  ]
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, ACTIVITY_FEED_LIMIT);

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

  const userActivityMap = new Map<
    string,
    {
      id: string;
      feedbackCount: number;
      voteCount: number;
      commentCount: number;
      watchCount: number;
      lastActiveAt: Date | null;
    }
  >();

  const getUserActivity = (id: string) => {
    const existing = userActivityMap.get(id);
    if (existing) return existing;
    const next = {
      id,
      feedbackCount: 0,
      voteCount: 0,
      commentCount: 0,
      watchCount: 0,
      lastActiveAt: null,
    };
    userActivityMap.set(id, next);
    return next;
  };

  const setLastActive = (entry: { lastActiveAt: Date | null }, value: Date | null) => {
    if (!value) return;
    if (!entry.lastActiveAt || value > entry.lastActiveAt) {
      entry.lastActiveAt = value;
    }
  };

  for (const entry of userFeedbackCounts) {
    const target = getUserActivity(entry.authorId);
    target.feedbackCount = entry._count._all;
    setLastActive(target, entry._max.createdAt ?? null);
  }

  for (const entry of userVoteCounts) {
    const target = getUserActivity(entry.userId);
    target.voteCount = entry._count._all;
    setLastActive(target, entry._max.createdAt ?? null);
  }

  for (const entry of userCommentCounts) {
    const target = getUserActivity(entry.userId);
    target.commentCount = entry._count._all;
    setLastActive(target, entry._max.createdAt ?? null);
  }

  for (const entry of userWatchCounts) {
    const target = getUserActivity(entry.userId);
    target.watchCount = entry._count._all;
    setLastActive(target, entry._max.createdAt ?? null);
  }

  const userActivityBase = Array.from(userActivityMap.values())
    .map((entry) => ({
      ...entry,
      activityTotal:
        entry.feedbackCount +
        entry.voteCount +
        entry.commentCount +
        entry.watchCount,
    }))
    .sort((a, b) => {
      const totalDiff = b.activityTotal - a.activityTotal;
      if (totalDiff !== 0) return totalDiff;
      return (b.lastActiveAt?.getTime() ?? 0) - (a.lastActiveAt?.getTime() ?? 0);
    })
    .slice(0, 8);

  const userDetails = userActivityBase.length
    ? await prisma.user.findMany({
        where: { id: { in: userActivityBase.map((entry) => entry.id) } },
        select: { id: true, name: true, email: true, image: true },
      })
    : [];

  const userDetailMap = new Map(userDetails.map((user) => [user.id, user]));

  const userActivity = userActivityBase.map((entry) => {
    const details = userDetailMap.get(entry.id);
    return {
      id: entry.id,
      name: details?.name ?? null,
      email: details?.email ?? null,
      image: details?.image ?? null,
      feedbackCount: entry.feedbackCount,
      voteCount: entry.voteCount,
      commentCount: entry.commentCount,
      watchCount: entry.watchCount,
      activityTotal: entry.activityTotal,
      lastActiveAt: entry.lastActiveAt ? entry.lastActiveAt.toISOString() : null,
    };
  });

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
    activityFeed,
    userActivity,
    activityWindowDays: USER_ACTIVITY_DAYS,
    range: {
      days: RANGE_DAYS,
      start: dateKeys[0],
      end: dateKeys[dateKeys.length - 1],
    },
    activitySeriesByPlatform,
    feedbackStatusByPlatform,
    feedbackTypeByPlatform,
  };

  return <StatsDashboard data={data} />;
}
