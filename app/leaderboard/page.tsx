import { BadgeKey, UserRole } from "@prisma/client";

import { prisma } from "@/lib/db";
import { getSession } from "@/lib/authz";
import { BADGE_DEFINITIONS } from "@/lib/gamification/rules";
import { getUserLabel, getUserInitials } from "@/lib/user-display";

import { LeaderboardClient } from "./leaderboard-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Leaderboard",
};

const LEADERBOARD_LIMIT = 200;
const BADGE_SHOWCASE_LIMIT = 8;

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

type LeaderboardPageProps = {
  searchParams?: Promise<{
    includeAdmins?: string;
  }>;
};

export default async function LeaderboardPage({
  searchParams,
}: LeaderboardPageProps) {
  const session = await getSession();
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const isAdmin = session?.user?.role === "ADMIN";
  const includeAdmins =
    isAdmin &&
    (resolvedSearchParams?.includeAdmins === "1" ||
      resolvedSearchParams?.includeAdmins === "true");
  const leaderboardWhere = includeAdmins
    ? undefined
    : {
        user: {
          role: UserRole.USER,
        },
      };

  const [topUsers, currentStats, currentBadges] = await Promise.all([
    prisma.userStats.findMany({
      where: leaderboardWhere,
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
  const badgeShowcaseEntries = topUsers.slice(0, BADGE_SHOWCASE_LIMIT);
  const badgeShowcaseIds = badgeShowcaseEntries.map((entry) => entry.userId);
  const badgeShowcaseBadges: BadgeShowcaseBadge[] = BADGE_DEFINITIONS.map(
    (badge) => ({
      key: badge.key,
      title: badge.title,
      description: badge.description,
    })
  );
  const badgeShowcaseRecords = badgeShowcaseIds.length
    ? await prisma.userBadge.findMany({
        where: { userId: { in: badgeShowcaseIds } },
        select: { userId: true, badgeKey: true },
      })
    : [];
  const badgesByUserId = new Map<string, BadgeKey[]>();
  for (const record of badgeShowcaseRecords) {
    const existing = badgesByUserId.get(record.userId);
    if (existing) {
      existing.push(record.badgeKey);
    } else {
      badgesByUserId.set(record.userId, [record.badgeKey]);
    }
  }
  const badgeShowcaseUsers: BadgeShowcaseUser[] = badgeShowcaseEntries.map(
    (entry, index) => {
      const recordedBadges = badgesByUserId.get(entry.userId) ?? [];
      const earnedKeys = new Set(recordedBadges);
      for (const badge of BADGE_DEFINITIONS) {
        const currentValue = entry[badge.metric] ?? 0;
        if (currentValue >= badge.threshold) {
          earnedKeys.add(badge.key);
        }
      }
      const earnedBadgeKeys = BADGE_DEFINITIONS.filter((badge) =>
        earnedKeys.has(badge.key)
      ).map((badge) => badge.key);

      return {
        id: entry.userId,
        label: getUserLabel(entry.user),
        initials: getUserInitials(entry.user),
        image: entry.user.image,
        totalPoints: entry.totalPoints,
        earnedBadgeKeys,
        earnedBadgeCount: earnedKeys.size,
        rank: index + 1,
      };
    }
  );

  return (
    <LeaderboardClient
      topUsers={topUsers}
      isAdmin={isAdmin}
      includeAdmins={includeAdmins}
      currentUserId={session?.user?.id ?? null}
      isSignedIn={Boolean(session?.user)}
      currentStats={currentStats}
      earnedBadgeKeys={[...earnedBadgeKeys]}
      earnedBadgeCount={earnedBadgeCount}
      badgeShowcaseUsers={badgeShowcaseUsers}
      badgeShowcaseBadges={badgeShowcaseBadges}
    />
  );
}
