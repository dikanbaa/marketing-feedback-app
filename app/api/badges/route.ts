import { NextResponse } from "next/server"

import { getSession } from "@/lib/authz"
import { prisma } from "@/lib/db"
import { BADGE_DEFINITIONS } from "@/lib/gamification/rules"

export async function GET() {
  const session = await getSession()
  if (!session?.user?.id) {
    return NextResponse.json({
      badges: [],
      earnedCount: 0,
      totalCount: BADGE_DEFINITIONS.length,
      rank: null,
      totalPoints: null,
      pointsToNextRank: null,
    })
  }

  const [stats, earnedBadges] = await Promise.all([
    prisma.userStats.findUnique({
      where: { userId: session.user.id },
      select: {
        totalPoints: true,
        voteCount: true,
        commentCount: true,
        ideaCount: true,
        successCount: true,
        releaseReadCount: true,
        updatedAt: true,
      },
    }),
    prisma.userBadge.findMany({
      where: { userId: session.user.id },
      select: { badgeKey: true },
    }),
  ])

  const earnedSet = new Set(earnedBadges.map((badge) => badge.badgeKey))
  const badges = BADGE_DEFINITIONS.map((badge) => {
    const currentValue = stats?.[badge.metric] ?? 0
    const earned = earnedSet.has(badge.key) || currentValue >= badge.threshold
    const progress =
      badge.threshold > 0 ? Math.min(currentValue / badge.threshold, 1) : 1
    return {
      key: badge.key,
      title: badge.title,
      description: badge.description,
      threshold: badge.threshold,
      currentValue,
      earned,
      progress,
    }
  })

  let rank: number | null = null
  let pointsToNextRank: number | null = null

  if (stats) {
    const [higherCount, tieCount, nextHigher] = await Promise.all([
      prisma.userStats.count({
        where: { totalPoints: { gt: stats.totalPoints } },
      }),
      prisma.userStats.count({
        where: {
          totalPoints: stats.totalPoints,
          updatedAt: { gt: stats.updatedAt },
        },
      }),
      prisma.userStats.findFirst({
        where: { totalPoints: { gt: stats.totalPoints } },
        orderBy: [{ totalPoints: "asc" }, { updatedAt: "asc" }],
        select: { totalPoints: true },
      }),
    ])

    rank = higherCount + tieCount + 1
    if (rank > 1) {
      if (tieCount > 0) {
        pointsToNextRank = 1
      } else if (nextHigher) {
        pointsToNextRank = Math.max(
          1,
          nextHigher.totalPoints - stats.totalPoints + 1
        )
      }
    }
  }

  return NextResponse.json({
    badges,
    earnedCount: badges.filter((badge) => badge.earned).length,
    totalCount: BADGE_DEFINITIONS.length,
    rank,
    totalPoints: stats?.totalPoints ?? null,
    pointsToNextRank,
  })
}
