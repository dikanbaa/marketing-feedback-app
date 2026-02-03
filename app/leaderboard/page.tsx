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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export const dynamic = "force-dynamic";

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
      take: 20,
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

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
        <p className="text-muted-foreground">
          Top contributors ranked by all-time points.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <Card>
          <CardHeader>
            <CardTitle>All-time leaders</CardTitle>
          </CardHeader>
          <CardContent>
            {topUsers.length === 0 ? (
              <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
                No activity yet. Votes and comments will populate the leaderboard.
              </div>
            ) : (
              <div className="space-y-3">
                {topUsers.map((entry, index) => {
                  const label = getUserLabel(entry.user);
                  const initials = getUserInitials(entry.user);
                  const isTop = index === 0;
                  return (
                    <div
                      key={entry.userId}
                      className="flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="text-sm font-semibold text-muted-foreground">
                          #{index + 1}
                        </div>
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
                      {isTop ? <Badge variant="secondary">First place</Badge> : null}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your badges</CardTitle>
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
              <div className="flex flex-wrap gap-2">
                {BADGE_DEFINITIONS.map((badge) => {
                  const currentValue = currentStats?.[badge.metric] ?? 0;
                  const earned =
                    earnedBadgeKeys.has(badge.key) ||
                    currentValue >= badge.threshold;
                  const Icon = BADGE_ICONS[badge.key];
                  return (
                    <Badge
                      key={badge.key}
                      variant={earned ? "secondary" : "outline"}
                      className="gap-2 px-2 py-1 text-xs"
                      title={badge.description}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="font-medium">{badge.title}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {earned
                          ? "Earned"
                          : `${currentValue}/${badge.threshold}`}
                      </span>
                    </Badge>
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
