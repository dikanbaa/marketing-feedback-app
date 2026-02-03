import Link from "next/link";
import { BadgeKey } from "@prisma/client";
import {
  BookOpenCheck,
  Lightbulb,
  Medal,
  MessageSquare,
  Sparkles,
  ThumbsUp,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

import { prisma } from "@/lib/db";
import { getSession } from "@/lib/authz";
import { BADGE_DEFINITIONS } from "@/lib/gamification/rules";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export const dynamic = "force-dynamic";
const LEADERBOARD_LIMIT = 200;

const BADGE_ICONS: Record<BadgeKey, LucideIcon> = {
  FIRST_VOTE: ThumbsUp,
  FIRST_COMMENT: MessageSquare,
  FIRST_IDEA: Lightbulb,
  FIRST_SUCCESS: Sparkles,
  FIRST_RELEASE_READ: BookOpenCheck,
  CONTRIBUTOR_BRONZE: Medal,
  CONTRIBUTOR_SILVER: Medal,
  CONTRIBUTOR_GOLD: Trophy,
  IDEA_FACTORY_BRONZE: Lightbulb,
  IDEA_FACTORY_SILVER: Lightbulb,
  IDEA_FACTORY_GOLD: Lightbulb,
  COMMUNITY_HELPER_BRONZE: Users,
  COMMUNITY_HELPER_SILVER: Users,
  COMMUNITY_HELPER_GOLD: Users,
};

type BadgeTone = {
  container: string;
  iconBg: string;
  icon: string;
  progress: string;
  chip: string;
};

const DEFAULT_BADGE_TONE: BadgeTone = {
  container: "border-muted/60 bg-muted/30",
  iconBg: "bg-muted/60 text-muted-foreground",
  icon: "text-muted-foreground",
  progress: "bg-muted-foreground/60",
  chip: "bg-muted text-muted-foreground",
};

const BADGE_TONES: Partial<Record<BadgeKey, BadgeTone>> = {
  FIRST_VOTE: {
    container:
      "border-sky-500/30 bg-gradient-to-br from-sky-500/10 to-blue-500/10 dark:border-sky-400/40 dark:from-sky-500/20 dark:to-blue-500/20",
    iconBg: "bg-sky-500/15 text-sky-600 dark:text-sky-200",
    icon: "text-sky-600 dark:text-sky-200",
    progress: "bg-sky-500/80",
    chip: "bg-sky-500 text-white",
  },
  FIRST_COMMENT: {
    container:
      "border-violet-500/30 bg-gradient-to-br from-violet-500/10 to-purple-500/10 dark:border-violet-400/40 dark:from-violet-500/20 dark:to-purple-500/20",
    iconBg: "bg-violet-500/15 text-violet-600 dark:text-violet-200",
    icon: "text-violet-600 dark:text-violet-200",
    progress: "bg-violet-500/80",
    chip: "bg-violet-500 text-white",
  },
  FIRST_IDEA: {
    container:
      "border-amber-500/30 bg-gradient-to-br from-amber-500/10 to-orange-500/10 dark:border-amber-400/40 dark:from-amber-500/20 dark:to-orange-500/20",
    iconBg: "bg-amber-500/15 text-amber-600 dark:text-amber-200",
    icon: "text-amber-600 dark:text-amber-200",
    progress: "bg-amber-500/80",
    chip: "bg-amber-500 text-white",
  },
  FIRST_SUCCESS: {
    container:
      "border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 dark:border-emerald-400/40 dark:from-emerald-500/20 dark:to-teal-500/20",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-200",
    icon: "text-emerald-600 dark:text-emerald-200",
    progress: "bg-emerald-500/80",
    chip: "bg-emerald-500 text-white",
  },
  FIRST_RELEASE_READ: {
    container:
      "border-cyan-500/30 bg-gradient-to-br from-cyan-500/10 to-sky-500/10 dark:border-cyan-400/40 dark:from-cyan-500/20 dark:to-sky-500/20",
    iconBg: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-200",
    icon: "text-cyan-600 dark:text-cyan-200",
    progress: "bg-cyan-500/80",
    chip: "bg-cyan-500 text-white",
  },
  CONTRIBUTOR_BRONZE: {
    container:
      "border-orange-500/30 bg-gradient-to-br from-orange-500/10 to-amber-500/10 dark:border-orange-400/40 dark:from-orange-500/20 dark:to-amber-500/20",
    iconBg: "bg-orange-500/15 text-orange-600 dark:text-orange-200",
    icon: "text-orange-600 dark:text-orange-200",
    progress: "bg-orange-500/80",
    chip: "bg-orange-500 text-white",
  },
  CONTRIBUTOR_SILVER: {
    container:
      "border-slate-400/40 bg-gradient-to-br from-slate-200/70 to-slate-400/30 dark:border-slate-400/40 dark:from-slate-500/20 dark:to-slate-400/10",
    iconBg: "bg-slate-500/15 text-slate-600 dark:text-slate-200",
    icon: "text-slate-600 dark:text-slate-200",
    progress: "bg-slate-500/80",
    chip: "bg-slate-500 text-white",
  },
  CONTRIBUTOR_GOLD: {
    container:
      "border-yellow-500/40 bg-gradient-to-br from-yellow-500/15 to-amber-500/10 dark:border-yellow-400/40 dark:from-yellow-500/25 dark:to-amber-500/20",
    iconBg: "bg-yellow-500/20 text-yellow-700 dark:text-yellow-200",
    icon: "text-yellow-700 dark:text-yellow-200",
    progress: "bg-yellow-500/80",
    chip: "bg-yellow-500 text-amber-950",
  },
  IDEA_FACTORY_BRONZE: {
    container:
      "border-rose-500/30 bg-gradient-to-br from-rose-500/10 to-orange-500/10 dark:border-rose-400/40 dark:from-rose-500/20 dark:to-orange-500/20",
    iconBg: "bg-rose-500/15 text-rose-600 dark:text-rose-200",
    icon: "text-rose-600 dark:text-rose-200",
    progress: "bg-rose-500/80",
    chip: "bg-rose-500 text-white",
  },
  IDEA_FACTORY_SILVER: {
    container:
      "border-fuchsia-500/30 bg-gradient-to-br from-fuchsia-500/10 to-violet-500/10 dark:border-fuchsia-400/40 dark:from-fuchsia-500/20 dark:to-violet-500/20",
    iconBg: "bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-200",
    icon: "text-fuchsia-600 dark:text-fuchsia-200",
    progress: "bg-fuchsia-500/80",
    chip: "bg-fuchsia-500 text-white",
  },
  IDEA_FACTORY_GOLD: {
    container:
      "border-purple-500/30 bg-gradient-to-br from-purple-500/10 to-pink-500/10 dark:border-purple-400/40 dark:from-purple-500/20 dark:to-pink-500/20",
    iconBg: "bg-purple-500/15 text-purple-600 dark:text-purple-200",
    icon: "text-purple-600 dark:text-purple-200",
    progress: "bg-purple-500/80",
    chip: "bg-purple-500 text-white",
  },
  COMMUNITY_HELPER_BRONZE: {
    container:
      "border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-lime-500/10 dark:border-emerald-400/40 dark:from-emerald-500/20 dark:to-lime-500/20",
    iconBg: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-200",
    icon: "text-emerald-600 dark:text-emerald-200",
    progress: "bg-emerald-500/80",
    chip: "bg-emerald-500 text-white",
  },
  COMMUNITY_HELPER_SILVER: {
    container:
      "border-teal-500/30 bg-gradient-to-br from-teal-500/10 to-emerald-500/10 dark:border-teal-400/40 dark:from-teal-500/20 dark:to-emerald-500/20",
    iconBg: "bg-teal-500/15 text-teal-600 dark:text-teal-200",
    icon: "text-teal-600 dark:text-teal-200",
    progress: "bg-teal-500/80",
    chip: "bg-teal-500 text-white",
  },
  COMMUNITY_HELPER_GOLD: {
    container:
      "border-green-500/30 bg-gradient-to-br from-green-500/10 to-emerald-500/10 dark:border-green-400/40 dark:from-green-500/20 dark:to-emerald-500/20",
    iconBg: "bg-green-500/15 text-green-600 dark:text-green-200",
    icon: "text-green-600 dark:text-green-200",
    progress: "bg-green-500/80",
    chip: "bg-green-500 text-white",
  },
};

const RANK_STYLES = [
  {
    row: "bg-amber-500/10",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-200",
  },
  {
    row: "bg-slate-500/10",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-200",
  },
  {
    row: "bg-orange-500/10",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-200",
  },
];

function getBadgeTone(key: BadgeKey) {
  return BADGE_TONES[key] ?? DEFAULT_BADGE_TONE;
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

export default async function LeaderboardPage() {
  const session = await getSession();
  const numberFormatter = new Intl.NumberFormat("en-US");

  const [topUsers, currentStats, currentBadges] = await Promise.all([
    prisma.userStats.findMany({
      orderBy: [{ totalPoints: "desc" }, { updatedAt: "desc" }],
      take: LEADERBOARD_LIMIT,
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true },
        },
      },
    }),
    session?.user
      ? prisma.userStats.findUnique({
          where: { userId: session.user.id },
          select: {
            totalPoints: true,
            voteCount: true,
            commentCount: true,
            ideaCount: true,
            successCount: true,
            releaseReadCount: true,
          },
        })
      : Promise.resolve(null),
    session?.user
      ? prisma.userBadge.findMany({
          where: { userId: session.user.id },
          select: { badgeKey: true },
        })
      : Promise.resolve([]),
  ]);

  const earnedBadgeKeys = new Set(currentBadges.map((badge) => badge.badgeKey));
  const earnedBadgeCount = BADGE_DEFINITIONS.reduce((count, badge) => {
    const currentValue = currentStats?.[badge.metric] ?? 0;
    const earned =
      earnedBadgeKeys.has(badge.key) || currentValue >= badge.threshold;
    return count + (earned ? 1 : 0);
  }, 0);
  const podiumUsers = topUsers.slice(0, 3);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
          <Badge variant="secondary" className="text-xs">
            All-time
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Top contributors ranked by all-time points.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2.2fr,1fr]">
        <Card>
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>All-time leaders</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Showing top {topUsers.length} contributors
                </p>
              </div>
              <Badge variant="secondary" className="text-xs">
                Updated live
              </Badge>
            </div>
            {podiumUsers.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {podiumUsers.map((entry, index) => {
                  const label = getUserLabel(entry.user);
                  const initials = getUserInitials(entry.user);
                  const rankStyle = RANK_STYLES[index];
                  const rankLabel = `#${index + 1}`;
                  const RankIcon = index === 0 ? Trophy : Medal;
                  return (
                    <div
                      key={entry.userId}
                      className={cn("rounded-xl border p-3", rankStyle?.row)}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9">
                            <AvatarImage
                              src={entry.user.image ?? undefined}
                              alt={label}
                            />
                            <AvatarFallback>{initials}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="text-sm font-semibold">{label}</div>
                            <div className="text-xs text-muted-foreground">
                              {numberFormatter.format(entry.totalPoints)} points
                            </div>
                          </div>
                        </div>
                        <Badge
                          className={cn(
                            "gap-1 border-0 px-2 py-0 text-[10px] uppercase tracking-wide",
                            rankStyle?.badge ?? "bg-muted text-muted-foreground",
                          )}
                          title={index === 0 ? "Champion" : "Top 3"}
                        >
                          <RankIcon className="size-3" />
                          {rankLabel}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </CardHeader>
          <CardContent>
            {topUsers.length === 0 ? (
              <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
                No activity yet. Votes and comments will populate the leaderboard.
              </div>
            ) : (
              <div className="rounded-xl border">
                <div className="max-h-[520px] overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 z-10 bg-card/95 text-xs text-muted-foreground backdrop-blur">
                      <tr className="border-b">
                        <th className="px-4 py-2 text-left font-medium">Rank</th>
                        <th className="px-4 py-2 text-left font-medium">
                          Contributor
                        </th>
                        <th className="px-4 py-2 text-right font-medium">
                          Points
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {topUsers.map((entry, index) => {
                        const label = getUserLabel(entry.user);
                        const initials = getUserInitials(entry.user);
                        const rankStyle = RANK_STYLES[index];
                        const isCurrentUser =
                          entry.userId === session?.user?.id;
                        return (
                          <tr
                            key={entry.userId}
                            className={cn(
                              "border-b last:border-b-0",
                              rankStyle?.row,
                              isCurrentUser && "bg-primary/5",
                            )}
                          >
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold",
                                  rankStyle?.badge ??
                                    "bg-muted text-muted-foreground",
                                )}
                              >
                                {index + 1}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="size-8">
                                  <AvatarImage
                                    src={entry.user.image ?? undefined}
                                    alt={label}
                                  />
                                  <AvatarFallback>{initials}</AvatarFallback>
                                </Avatar>
                                <div className="text-sm font-medium">
                                  {label}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="text-sm font-semibold">
                                {numberFormatter.format(entry.totalPoints)}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                points
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="space-y-2">
            <CardTitle>Your badges</CardTitle>
            {session?.user ? (
              <p className="text-sm text-muted-foreground">
                {earnedBadgeCount} of {BADGE_DEFINITIONS.length} earned
              </p>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {!session?.user ? (
              <div className="space-y-3 text-sm text-muted-foreground">
                <p>Sign in to track your achievements and points.</p>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {BADGE_DEFINITIONS.map((badge) => {
                  const currentValue = currentStats?.[badge.metric] ?? 0;
                  const earned =
                    earnedBadgeKeys.has(badge.key) ||
                    currentValue >= badge.threshold;
                  const progress =
                    badge.threshold > 0
                      ? Math.min(currentValue / badge.threshold, 1)
                      : 1;
                  const Icon = BADGE_ICONS[badge.key];
                  const tone = getBadgeTone(badge.key);
                  return (
                    <div
                      key={badge.key}
                      className={cn(
                        "rounded-xl border p-3",
                        earned
                          ? cn(tone.container, "shadow-sm")
                          : "border-dashed bg-muted/30",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-full border",
                              earned
                                ? tone.iconBg
                                : "bg-muted/60 text-muted-foreground",
                            )}
                          >
                            <Icon
                              className={cn(
                                "h-5 w-5",
                                earned ? tone.icon : "text-muted-foreground",
                              )}
                            />
                          </div>
                          <div>
                            <div
                              className={cn(
                                "text-sm font-semibold",
                                !earned && "text-muted-foreground",
                              )}
                            >
                              {badge.title}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {badge.description}
                            </div>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            "border-0 px-2 py-0 text-[10px] uppercase tracking-wide",
                            earned ? tone.chip : "bg-muted text-muted-foreground",
                          )}
                        >
                          {earned ? "Earned" : "In progress"}
                        </Badge>
                      </div>
                      <div className="mt-3 flex items-center gap-2 text-[10px] text-muted-foreground">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted/70">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              earned
                                ? tone.progress
                                : "bg-muted-foreground/40",
                            )}
                            style={{ width: `${progress * 100}%` }}
                          />
                        </div>
                        <span>
                          {Math.min(currentValue, badge.threshold)}/
                          {badge.threshold}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
