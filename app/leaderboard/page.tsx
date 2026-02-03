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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
      "border-sky-500/40 bg-gradient-to-br from-sky-500/25 via-blue-500/15 to-indigo-500/20 dark:border-sky-400/50 dark:from-sky-500/30 dark:via-blue-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-sky-500/25 to-indigo-500/25 text-sky-700 dark:text-sky-100",
    icon: "text-sky-700 dark:text-sky-100",
    progress: "bg-gradient-to-r from-sky-500 to-indigo-500",
    chip: "bg-gradient-to-r from-sky-500 to-indigo-500 text-white",
  },
  FIRST_COMMENT: {
    container:
      "border-violet-500/40 bg-gradient-to-br from-violet-500/25 via-fuchsia-500/15 to-pink-500/20 dark:border-violet-400/50 dark:from-violet-500/30 dark:via-fuchsia-500/20 dark:to-pink-500/25",
    iconBg:
      "bg-gradient-to-br from-violet-500/25 to-pink-500/25 text-violet-700 dark:text-violet-100",
    icon: "text-violet-700 dark:text-violet-100",
    progress: "bg-gradient-to-r from-violet-500 to-pink-500",
    chip: "bg-gradient-to-r from-violet-500 to-pink-500 text-white",
  },
  FIRST_IDEA: {
    container:
      "border-amber-500/40 bg-gradient-to-br from-amber-500/25 via-orange-500/15 to-rose-500/20 dark:border-amber-400/50 dark:from-amber-500/30 dark:via-orange-500/20 dark:to-rose-500/25",
    iconBg:
      "bg-gradient-to-br from-amber-500/25 to-rose-500/25 text-amber-700 dark:text-amber-100",
    icon: "text-amber-700 dark:text-amber-100",
    progress: "bg-gradient-to-r from-amber-500 to-rose-500",
    chip: "bg-gradient-to-r from-amber-500 to-rose-500 text-white",
  },
  FIRST_SUCCESS: {
    container:
      "border-emerald-500/40 bg-gradient-to-br from-emerald-500/25 via-teal-500/15 to-cyan-500/20 dark:border-emerald-400/50 dark:from-emerald-500/30 dark:via-teal-500/20 dark:to-cyan-500/25",
    iconBg:
      "bg-gradient-to-br from-emerald-500/25 to-cyan-500/25 text-emerald-700 dark:text-emerald-100",
    icon: "text-emerald-700 dark:text-emerald-100",
    progress: "bg-gradient-to-r from-emerald-500 to-cyan-500",
    chip: "bg-gradient-to-r from-emerald-500 to-cyan-500 text-white",
  },
  FIRST_RELEASE_READ: {
    container:
      "border-cyan-500/40 bg-gradient-to-br from-cyan-500/25 via-sky-500/15 to-indigo-500/20 dark:border-cyan-400/50 dark:from-cyan-500/30 dark:via-sky-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-cyan-500/25 to-indigo-500/25 text-cyan-700 dark:text-cyan-100",
    icon: "text-cyan-700 dark:text-cyan-100",
    progress: "bg-gradient-to-r from-cyan-500 to-indigo-500",
    chip: "bg-gradient-to-r from-cyan-500 to-indigo-500 text-white",
  },
  CONTRIBUTOR_BRONZE: {
    container:
      "border-orange-500/40 bg-gradient-to-br from-orange-500/25 via-amber-500/15 to-rose-500/20 dark:border-orange-400/50 dark:from-orange-500/30 dark:via-amber-500/20 dark:to-rose-500/25",
    iconBg:
      "bg-gradient-to-br from-orange-500/25 to-rose-500/25 text-orange-700 dark:text-orange-100",
    icon: "text-orange-700 dark:text-orange-100",
    progress: "bg-gradient-to-r from-orange-500 to-rose-500",
    chip: "bg-gradient-to-r from-orange-500 to-rose-500 text-white",
  },
  CONTRIBUTOR_SILVER: {
    container:
      "border-slate-400/50 bg-gradient-to-br from-slate-200/80 via-slate-400/30 to-cyan-400/20 dark:border-slate-400/60 dark:from-slate-500/30 dark:via-slate-400/20 dark:to-cyan-400/20",
    iconBg:
      "bg-gradient-to-br from-slate-400/30 to-cyan-400/30 text-slate-700 dark:text-slate-100",
    icon: "text-slate-700 dark:text-slate-100",
    progress: "bg-gradient-to-r from-slate-500 to-cyan-500",
    chip: "bg-gradient-to-r from-slate-500 to-cyan-500 text-white",
  },
  CONTRIBUTOR_GOLD: {
    container:
      "border-yellow-500/50 bg-gradient-to-br from-yellow-400/30 via-amber-500/20 to-orange-500/20 dark:border-yellow-400/60 dark:from-yellow-400/35 dark:via-amber-500/25 dark:to-orange-500/25",
    iconBg:
      "bg-gradient-to-br from-yellow-400/35 to-orange-500/25 text-yellow-800 dark:text-yellow-100",
    icon: "text-yellow-800 dark:text-yellow-100",
    progress: "bg-gradient-to-r from-yellow-400 to-orange-500",
    chip: "bg-gradient-to-r from-yellow-400 to-orange-500 text-amber-950",
  },
  IDEA_FACTORY_BRONZE: {
    container:
      "border-rose-500/40 bg-gradient-to-br from-rose-500/25 via-orange-500/15 to-amber-500/20 dark:border-rose-400/50 dark:from-rose-500/30 dark:via-orange-500/20 dark:to-amber-500/25",
    iconBg:
      "bg-gradient-to-br from-rose-500/25 to-amber-500/25 text-rose-700 dark:text-rose-100",
    icon: "text-rose-700 dark:text-rose-100",
    progress: "bg-gradient-to-r from-rose-500 to-amber-500",
    chip: "bg-gradient-to-r from-rose-500 to-amber-500 text-white",
  },
  IDEA_FACTORY_SILVER: {
    container:
      "border-fuchsia-500/40 bg-gradient-to-br from-fuchsia-500/25 via-indigo-500/15 to-sky-500/20 dark:border-fuchsia-400/50 dark:from-fuchsia-500/30 dark:via-indigo-500/20 dark:to-sky-500/25",
    iconBg:
      "bg-gradient-to-br from-fuchsia-500/25 to-sky-500/25 text-fuchsia-700 dark:text-fuchsia-100",
    icon: "text-fuchsia-700 dark:text-fuchsia-100",
    progress: "bg-gradient-to-r from-fuchsia-500 to-sky-500",
    chip: "bg-gradient-to-r from-fuchsia-500 to-sky-500 text-white",
  },
  IDEA_FACTORY_GOLD: {
    container:
      "border-purple-500/40 bg-gradient-to-br from-purple-500/25 via-pink-500/15 to-indigo-500/20 dark:border-purple-400/50 dark:from-purple-500/30 dark:via-pink-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-purple-500/25 to-indigo-500/25 text-purple-700 dark:text-purple-100",
    icon: "text-purple-700 dark:text-purple-100",
    progress: "bg-gradient-to-r from-purple-500 to-indigo-500",
    chip: "bg-gradient-to-r from-purple-500 to-indigo-500 text-white",
  },
  COMMUNITY_HELPER_BRONZE: {
    container:
      "border-emerald-500/40 bg-gradient-to-br from-emerald-500/25 via-lime-500/15 to-amber-400/20 dark:border-emerald-400/50 dark:from-emerald-500/30 dark:via-lime-500/20 dark:to-amber-400/25",
    iconBg:
      "bg-gradient-to-br from-emerald-500/25 to-lime-500/25 text-emerald-700 dark:text-emerald-100",
    icon: "text-emerald-700 dark:text-emerald-100",
    progress: "bg-gradient-to-r from-emerald-500 to-lime-500",
    chip: "bg-gradient-to-r from-emerald-500 to-lime-500 text-white",
  },
  COMMUNITY_HELPER_SILVER: {
    container:
      "border-teal-500/40 bg-gradient-to-br from-teal-500/25 via-sky-500/15 to-indigo-500/20 dark:border-teal-400/50 dark:from-teal-500/30 dark:via-sky-500/20 dark:to-indigo-500/25",
    iconBg:
      "bg-gradient-to-br from-teal-500/25 to-indigo-500/25 text-teal-700 dark:text-teal-100",
    icon: "text-teal-700 dark:text-teal-100",
    progress: "bg-gradient-to-r from-teal-500 to-indigo-500",
    chip: "bg-gradient-to-r from-teal-500 to-indigo-500 text-white",
  },
  COMMUNITY_HELPER_GOLD: {
    container:
      "border-green-500/40 bg-gradient-to-br from-green-500/25 via-emerald-500/15 to-cyan-500/20 dark:border-green-400/50 dark:from-green-500/30 dark:via-emerald-500/20 dark:to-cyan-500/25",
    iconBg:
      "bg-gradient-to-br from-green-500/25 to-cyan-500/25 text-green-700 dark:text-green-100",
    icon: "text-green-700 dark:text-green-100",
    progress: "bg-gradient-to-r from-green-500 to-cyan-500",
    chip: "bg-gradient-to-r from-green-500 to-cyan-500 text-white",
  },
};

const RANK_STYLES = [
  {
    row: "bg-gradient-to-r from-amber-400/25 via-rose-400/10 to-transparent",
    badge:
      "bg-gradient-to-r from-amber-400/30 to-rose-400/20 text-amber-800 dark:text-amber-100",
  },
  {
    row: "bg-gradient-to-r from-slate-400/25 via-sky-400/10 to-transparent",
    badge:
      "bg-gradient-to-r from-slate-400/30 to-sky-400/20 text-slate-800 dark:text-slate-100",
  },
  {
    row: "bg-gradient-to-r from-orange-400/25 via-pink-400/10 to-transparent",
    badge:
      "bg-gradient-to-r from-orange-400/30 to-pink-400/20 text-orange-800 dark:text-orange-100",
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
          <h1 className="text-3xl font-semibold tracking-tight">
            <span className="bg-gradient-to-r from-foreground via-foreground to-foreground/60 bg-clip-text text-transparent">
              Leaderboard
            </span>
          </h1>
          <Badge
            variant="outline"
            className="border-white/10 bg-gradient-to-r from-fuchsia-500/25 via-indigo-500/20 to-cyan-500/20 text-[10px] uppercase tracking-[0.2em] text-foreground/80"
          >
            All-time
          </Badge>
        </div>
        <p className="text-muted-foreground">
          Top contributors ranked by all-time points.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2.2fr,1fr]">
        <Card className="relative overflow-hidden border-muted/60 bg-card/80 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-500/50 to-sky-500/50" />
          <div className="pointer-events-none absolute -top-24 right-0 h-40 w-40 rounded-full bg-gradient-to-br from-fuchsia-500/25 to-sky-500/15 blur-3xl" />
          <CardHeader className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>All-time leaders</CardTitle>
                <CardDescription>
                  Showing top {topUsers.length} contributors
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="border-white/10 bg-gradient-to-r from-fuchsia-500/15 via-indigo-500/10 to-sky-500/15 text-[10px] uppercase tracking-[0.2em] text-foreground/70"
              >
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
                      className={cn(
                        "rounded-2xl border p-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
                        rankStyle?.row,
                      )}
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
                            "gap-1 border-0 px-2 py-0 text-[10px] uppercase tracking-wide shadow-sm",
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
              <div className="rounded-2xl border border-muted/60 bg-background/40 backdrop-blur">
                <div className="max-h-[520px] overflow-auto">
                  <table className="w-full text-[13px]">
                    <thead className="sticky top-0 z-10 bg-card/80 text-[11px] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur">
                      <tr className="border-b border-muted/40">
                        <th className="px-4 py-2 text-left font-medium">
                          Rank
                        </th>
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
                              "border-b border-muted/40 transition-colors last:border-b-0 hover:bg-muted/40",
                              rankStyle?.row,
                              isCurrentUser && "bg-primary/10",
                            )}
                          >
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold shadow-sm ring-1 ring-white/10",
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
                              <div className="text-sm font-semibold tabular-nums">
                                {numberFormatter.format(entry.totalPoints)}
                              </div>
                              <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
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

        <Card className="relative overflow-hidden border-muted/60 bg-card/80 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-cyan-500/50" />
          <div className="pointer-events-none absolute -top-24 left-0 h-40 w-40 rounded-full bg-gradient-to-br from-emerald-500/25 to-cyan-500/15 blur-3xl" />
          <CardHeader className="space-y-2">
            <CardTitle>Your badges</CardTitle>
            {session?.user ? (
              <CardDescription>
                {earnedBadgeCount} of {BADGE_DEFINITIONS.length} earned
              </CardDescription>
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
                        "group rounded-2xl border p-4 transition-all duration-200",
                        earned
                          ? cn(
                              tone.container,
                              "shadow-[0_12px_30px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:shadow-lg",
                            )
                          : "border-dashed bg-muted/20 opacity-80",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              "flex h-10 w-10 items-center justify-center rounded-full border ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-105",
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
                            "border-0 px-2 py-0 text-[10px] uppercase tracking-[0.2em] shadow-sm",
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
                              "h-full rounded-full transition-all duration-300",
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
