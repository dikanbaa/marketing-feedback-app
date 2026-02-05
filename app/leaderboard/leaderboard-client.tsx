"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, type Variants } from "motion/react";
import { Medal, Trophy } from "@phosphor-icons/react/ssr";
import type { BadgeKey } from "@prisma/client";

import {
  BADGE_DEFINITIONS,
  POINTS,
  type BadgeMetric,
} from "@/lib/gamification/rules";
import { BADGE_ICONS, getBadgeTone } from "@/lib/gamification/badge-visuals";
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
import { TiltCard } from "@/components/ui/tilt-card";

type LeaderboardUser = {
  userId: string;
  totalPoints: number;
  voteCount: number;
  commentCount: number;
  ideaCount: number;
  successCount: number;
  releaseReadCount: number;
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
};

type LeaderboardStats = {
  totalPoints: number;
  voteCount: number;
  commentCount: number;
  ideaCount: number;
  successCount: number;
  releaseReadCount: number;
};

type BadgeShowcaseUser = {
  id: string;
  label: string;
  initials: string;
  image?: string | null;
  totalPoints: number;
  earnedBadgeKeys: BadgeKey[];
  earnedBadgeCount: number;
  rank: number;
};

type BadgeShowcaseBadge = {
  key: BadgeKey;
  title: string;
  description: string;
};

type LeaderboardClientProps = {
  topUsers: LeaderboardUser[];
  isAdmin: boolean;
  includeAdmins: boolean;
  currentUserId: string | null;
  isSignedIn: boolean;
  currentStats: LeaderboardStats | null;
  earnedBadgeKeys: BadgeKey[];
  earnedBadgeCount: number;
  badgeShowcaseUsers: BadgeShowcaseUser[];
  badgeShowcaseBadges: BadgeShowcaseBadge[];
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

const BADGE_METRIC_LABELS: Record<BadgeMetric, string> = {
  totalPoints: "points",
  voteCount: "votes",
  commentCount: "comments",
  ideaCount: "ideas",
  successCount: "success stories",
  releaseReadCount: "release notes",
};

const POINTS_GUIDE = [
  { label: "Votes", value: POINTS.vote },
  { label: "Comments", value: POINTS.comment },
  { label: "Ideas", value: POINTS.idea },
  { label: "Success stories", value: POINTS.success },
  { label: "Release reads", value: POINTS.releaseRead },
];

const LEADERBOARD_ADMIN_STORAGE_KEY = "pulse:leaderboard:include-admins";

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring",
      stiffness: 240,
      damping: 20,
    },
  },
};

const gridVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.08,
    },
  },
};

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

export function LeaderboardClient({
  topUsers,
  isAdmin,
  includeAdmins,
  currentUserId,
  isSignedIn,
  currentStats,
  earnedBadgeKeys,
  earnedBadgeCount,
  badgeShowcaseUsers,
  badgeShowcaseBadges,
}: LeaderboardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const numberFormatter = React.useMemo(
    () => new Intl.NumberFormat("en-US"),
    []
  );
  const podiumUsers = topUsers.slice(0, 3);
  const earnedBadgeKeySet = React.useMemo(
    () => new Set(earnedBadgeKeys),
    [earnedBadgeKeys]
  );
  const leaderboardDataKey = includeAdmins ? "with-admins" : "users-only";
  const updateIncludeAdmins = React.useCallback(
    (nextValue: boolean) => {
      if (!isAdmin) return;
      try {
        localStorage.setItem(LEADERBOARD_ADMIN_STORAGE_KEY, String(nextValue));
      } catch {}
      const params = new URLSearchParams(searchParams?.toString());
      if (nextValue) {
        params.set("includeAdmins", "1");
      } else {
        params.delete("includeAdmins");
      }
      const query = params.toString();
      const nextUrl = query ? `/leaderboard?${query}` : "/leaderboard";
      router.replace(nextUrl);
      window.location.assign(nextUrl);
    },
    [isAdmin, router, searchParams]
  );

  React.useEffect(() => {
    if (!isAdmin) return;
    try {
      const stored = localStorage.getItem(LEADERBOARD_ADMIN_STORAGE_KEY);
      if (stored === null) return;
      const storedValue = stored === "true";
      if (storedValue !== includeAdmins) {
        updateIncludeAdmins(storedValue);
      }
    } catch {}
  }, [includeAdmins, isAdmin, updateIncludeAdmins]);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-4"
    >
      <motion.div variants={itemVariants} className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            <span className="bg-gradient-to-r from-foreground via-foreground to-foreground/60 bg-clip-text text-transparent">
              Leaderboard
            </span>
          </h1>
          <Badge
            variant="outline"
            className="animate-float border-white/10 bg-gradient-to-r from-fuchsia-500/25 via-indigo-500/20 to-cyan-500/20 text-[10px] uppercase tracking-[0.2em] text-foreground/80"
          >
            All-time
          </Badge>
          {isAdmin ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={includeAdmins}
              onClick={() => updateIncludeAdmins(!includeAdmins)}
              className={cn(
                "h-7 rounded-full px-3 text-[10px] uppercase tracking-[0.2em]",
                includeAdmins
                  ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-700 dark:text-emerald-200"
                  : "border-white/10 bg-muted/40 text-muted-foreground"
              )}
            >
              {includeAdmins ? "Admins visible" : "Admins hidden"}
            </Button>
          ) : null}
        </div>
        <p className="text-muted-foreground">
          Top contributors ranked by all-time points.
        </p>
      </motion.div>

      <motion.div
        variants={gridVariants}
        className="grid gap-4 lg:grid-cols-[2.2fr,1fr]"
      >
        <motion.div variants={itemVariants}>
          <Card className="relative gap-4 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-500/50 to-sky-500/50" />
            <div className="pointer-events-none absolute -top-24 right-0 h-40 w-40 rounded-full bg-gradient-to-br from-fuchsia-500/25 to-sky-500/15 blur-3xl" />
            <CardHeader className="space-y-2 px-5">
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
                <motion.div
                  key={`podium-${leaderboardDataKey}`}
                  variants={gridVariants}
                  className="grid gap-2 sm:grid-cols-3"
                >
                  {podiumUsers.map((entry, index) => {
                    const label = getUserLabel(entry.user);
                    const initials = getUserInitials(entry.user);
                    const rankStyle = RANK_STYLES[index];
                    const rankLabel = `#${index + 1}`;
                    const RankIcon = index === 0 ? Trophy : Medal;
                    return (
                      <motion.div
                        key={`${leaderboardDataKey}-${entry.userId}`}
                        variants={itemVariants}
                      >
                        <TiltCard tilt={6} scale={1.03} hoverLift={-3}>
                          <div
                            className={cn(
                              "rounded-xl border p-2.5 transition-all duration-200 hover:shadow-md",
                              rankStyle?.row
                            )}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="size-8">
                                  <AvatarImage
                                    src={entry.user.image ?? undefined}
                                    alt={label}
                                  />
                                  <AvatarFallback>{initials}</AvatarFallback>
                                </Avatar>
                                <div>
                                  <div className="text-[13px] font-semibold">
                                    {label}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {numberFormatter.format(entry.totalPoints)}{" "}
                                    points
                                  </div>
                                </div>
                              </div>
                              <Badge
                                className={cn(
                                  "gap-1 border-0 px-2 py-0 text-[9px] uppercase tracking-wide shadow-sm",
                                  rankStyle?.badge ??
                                    "bg-muted text-muted-foreground"
                                )}
                                title={index === 0 ? "Champion" : "Top 3"}
                              >
                                <RankIcon className="size-3" weight="duotone" />
                                {rankLabel}
                              </Badge>
                            </div>
                          </div>
                        </TiltCard>
                      </motion.div>
                    );
                  })}
                </motion.div>
              ) : null}
            </CardHeader>
            <CardContent className="px-5">
              {topUsers.length === 0 ? (
                <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
                  No activity yet. Votes and comments will populate the
                  leaderboard.
                </div>
              ) : (
                <div className="rounded-2xl border border-muted/60 bg-background/40 backdrop-blur">
                  <div className="max-h-[480px] overflow-auto">
                    <table className="w-full text-[12px]">
                      <thead className="sticky top-0 z-10 bg-card/80 text-[10px] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur">
                        <tr className="border-b border-muted/40">
                          <th className="px-3 py-1.5 text-left font-medium">
                            Rank
                          </th>
                          <th className="px-3 py-1.5 text-left font-medium">
                            Contributor
                          </th>
                          <th className="px-3 py-1.5 text-right font-medium">
                            Points
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {topUsers.map((entry, index) => {
                          const label = getUserLabel(entry.user);
                          const initials = getUserInitials(entry.user);
                          const rankStyle = RANK_STYLES[index];
                          const isCurrentUser = entry.userId === currentUserId;
                          return (
                            <tr
                              key={entry.userId}
                              className={cn(
                                "border-b border-muted/40 transition-colors last:border-b-0 hover:bg-muted/40",
                                rankStyle?.row,
                                isCurrentUser && "bg-primary/10"
                              )}
                            >
                              <td className="px-3 py-2">
                                <span
                                  className={cn(
                                    "inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold shadow-sm ring-1 ring-white/10",
                                    rankStyle?.badge ??
                                      "bg-muted text-muted-foreground"
                                  )}
                                >
                                  {index + 1}
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex items-center gap-3">
                                  <Avatar className="size-7">
                                    <AvatarImage
                                      src={entry.user.image ?? undefined}
                                      alt={label}
                                    />
                                    <AvatarFallback>{initials}</AvatarFallback>
                                  </Avatar>
                                  <div className="text-[13px] font-medium">
                                    {label}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="text-[13px] font-semibold tabular-nums">
                                  {numberFormatter.format(entry.totalPoints)}
                                </div>
                                <div className="text-[9px] uppercase tracking-wide text-muted-foreground">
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
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card
            id="your-badges"
            className="relative gap-4 scroll-mt-24 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-cyan-500/50" />
            <div className="pointer-events-none absolute -top-24 left-0 h-40 w-40 rounded-full bg-gradient-to-br from-emerald-500/25 to-cyan-500/15 blur-3xl" />
            <CardHeader className="space-y-2 px-5">
              <div className="flex items-center justify-between gap-2">
                <CardTitle>Your badges</CardTitle>
                {isSignedIn ? (
                  <Badge
                    variant="outline"
                    className="border-white/10 bg-muted/40 text-[9px] uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    {earnedBadgeCount}/{BADGE_DEFINITIONS.length}
                  </Badge>
                ) : null}
              </div>
              <CardDescription>
                Earn badges by voting, commenting, submitting ideas, sharing
                success stories, and reading release notes.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 px-5">
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border/60 bg-muted/20 px-3 py-2 text-[10px] text-muted-foreground">
                <span className="text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                  Points guide
                </span>
                {POINTS_GUIDE.map((entry) => (
                  <Badge
                    key={entry.label}
                    variant="outline"
                    className="border-border/60 bg-background/60 px-2 py-0 text-[9px] font-normal text-muted-foreground"
                  >
                    {entry.label} +{entry.value}
                  </Badge>
                ))}
              </div>
              {!isSignedIn ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Sign in to track your achievements and points.</p>
                  <Button asChild variant="secondary" size="sm">
                    <Link href="/login">Sign in</Link>
                  </Button>
                </div>
              ) : (
                <motion.div
                  variants={gridVariants}
                  className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-2"
                >
                  {BADGE_DEFINITIONS.map((badge) => {
                    const currentValue = currentStats?.[badge.metric] ?? 0;
                    const earned =
                      earnedBadgeKeySet.has(badge.key) ||
                      currentValue >= badge.threshold;
                    const progress =
                      badge.threshold > 0
                        ? Math.min(currentValue / badge.threshold, 1)
                        : 1;
                    const Icon = BADGE_ICONS[badge.key];
                    const tone = getBadgeTone(badge.key);
                    const metricLabel = BADGE_METRIC_LABELS[badge.metric];
                    return (
                      <motion.div key={badge.key} variants={itemVariants}>
                        <TiltCard tilt={5} scale={1.02} hoverLift={-2}>
                          <div
                            title={`${badge.title} - ${badge.description}${
                              earned ? "" : " (locked)"
                            }`}
                            className={cn(
                              "group rounded-lg border p-2.5 transition-all duration-200",
                              earned
                                ? cn(tone.container, "shadow-sm hover:shadow-md")
                                : "border-dashed bg-muted/20 opacity-80"
                            )}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <div
                                  className={cn(
                                    "flex h-7 w-7 items-center justify-center rounded-full border ring-1 ring-white/10 transition-transform duration-200 group-hover:scale-105",
                                    earned
                                      ? tone.iconBg
                                      : "bg-muted/60 text-muted-foreground"
                                  )}
                                >
                                  <Icon
                                    className={cn(
                                      "h-3.5 w-3.5",
                                      earned
                                        ? tone.icon
                                        : "text-muted-foreground"
                                    )}
                                    weight="duotone"
                                  />
                                </div>
                                <div
                                  className={cn(
                                    "text-[11px] font-semibold",
                                    !earned && "text-muted-foreground"
                                  )}
                                >
                                  {badge.title}
                                </div>
                              </div>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "border-0 px-2 py-0 text-[9px] uppercase tracking-[0.16em] shadow-sm",
                                  earned
                                    ? tone.chip
                                    : "bg-muted text-muted-foreground"
                                )}
                              >
                                {earned ? "Earned" : "In progress"}
                              </Badge>
                            </div>
                            <div className="mt-1 text-[10px] leading-snug text-muted-foreground">
                              {badge.description}
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-[9px] text-muted-foreground">
                              <div className="h-0.5 flex-1 overflow-hidden rounded-full bg-muted/70">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all duration-300",
                                    earned
                                      ? tone.progress
                                      : "bg-muted-foreground/40"
                                  )}
                                  style={{ width: `${progress * 100}%` }}
                                />
                              </div>
                              <span className="tabular-nums">
                                {Math.min(currentValue, badge.threshold)}/
                                {badge.threshold} {metricLabel}
                              </span>
                            </div>
                            <span className="sr-only">
                              {badge.description}
                            </span>
                          </div>
                        </TiltCard>
                      </motion.div>
                    );
                  })}
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="relative gap-4 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-fuchsia-500/50" />
          <div className="pointer-events-none absolute -top-24 right-0 h-40 w-40 rounded-full bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/15 blur-3xl" />
          <CardHeader className="space-y-1 px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Badge showcase</CardTitle>
                <CardDescription>
                  Explore the trophy cases from the leaderboard&apos;s top
                  contributors.
                </CardDescription>
              </div>
              <Badge
                variant="outline"
                className="border-white/10 bg-gradient-to-r from-indigo-500/15 via-fuchsia-500/10 to-purple-500/15 text-[10px] uppercase tracking-[0.2em] text-foreground/70"
              >
                Trophy cases
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="px-5">
            {badgeShowcaseUsers.length === 0 ? (
              <div className="rounded-xl border bg-card p-4 text-center text-sm text-muted-foreground">
                Badges will appear once contributors start earning them.
              </div>
            ) : (
              <motion.div
                key={`showcase-${leaderboardDataKey}`}
                variants={gridVariants}
                className="flex gap-3 overflow-x-auto py-2 pr-1"
              >
                {badgeShowcaseUsers.map((user) => {
                  const earnedBadgeSet = new Set(user.earnedBadgeKeys);
                  const rankStyle = RANK_STYLES[user.rank - 1];
                  return (
                    <motion.div
                      key={`${leaderboardDataKey}-${user.id}`}
                      variants={itemVariants}
                      className="min-w-[250px] max-w-[320px] flex-1"
                    >
                      <TiltCard tilt={7} scale={1.03} hoverLift={-4}>
                        <div
                          className={cn(
                            "group relative h-full rounded-xl border border-muted/50 bg-card/70 p-3 shadow-sm transition-all duration-200 hover:shadow-md",
                            rankStyle?.row
                          )}
                        >
                          <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                            <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-transparent" />
                          </div>
                          <div className="relative z-10 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <Avatar className="size-9 ring-1 ring-white/10">
                                  <AvatarImage
                                    src={user.image ?? undefined}
                                    alt={user.label}
                                  />
                                  <AvatarFallback>
                                    {user.initials}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <div className="text-[13px] font-semibold">
                                    {user.label}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {numberFormatter.format(user.totalPoints)}{" "}
                                    points
                                  </div>
                                </div>
                              </div>
                              <Badge
                                className={cn(
                                  "gap-1 border-0 px-2 py-0 text-[9px] uppercase tracking-wide shadow-sm",
                                  rankStyle?.badge ??
                                    "bg-muted text-muted-foreground",
                                  user.rank === 1 && "animate-pulse-glow"
                                )}
                              >
                                #{user.rank}
                              </Badge>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                              <span>{user.earnedBadgeCount} badges earned</span>
                              <span className="text-[9px] uppercase tracking-[0.2em]">
                                Trophy case
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {badgeShowcaseBadges.map((badge) => {
                                const earned = earnedBadgeSet.has(badge.key);
                                const tone = getBadgeTone(badge.key);
                                const Icon = BADGE_ICONS[badge.key];
                                const isFeatured =
                                  earned && badge.key.includes("GOLD");
                                return (
                                  <div
                                    key={badge.key}
                                    title={`${badge.title} - ${
                                      badge.description
                                    }${earned ? "" : " (locked)"}`}
                                    className={cn(
                                      "group/badge relative flex items-center justify-center rounded-lg border p-1.5 transition-all duration-200",
                                      earned
                                        ? cn(
                                            tone.container,
                                            "shadow-[0_10px_20px_rgba(15,23,42,0.08)] hover:-translate-y-0.5"
                                          )
                                        : "border-dashed bg-muted/20 opacity-60"
                                    )}
                                  >
                                    <div
                                      className={cn(
                                        "flex h-8 w-8 items-center justify-center rounded-full border ring-1 ring-white/10 transition-transform duration-200 group-hover/badge:scale-105",
                                        earned
                                          ? cn(
                                              tone.iconBg,
                                              isFeatured && "animate-pulse-glow"
                                            )
                                          : "bg-muted/60 text-muted-foreground"
                                      )}
                                    >
                                      <Icon
                                        className={cn(
                                          "h-3.5 w-3.5",
                                          earned
                                            ? tone.icon
                                            : "text-muted-foreground"
                                        )}
                                        weight="duotone"
                                      />
                                    </div>
                                    <span className="sr-only">
                                      {badge.title}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </TiltCard>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
