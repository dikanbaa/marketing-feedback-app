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

  return NextResponse.json({
    badges,
    earnedCount: badges.filter((badge) => badge.earned).length,
    totalCount: BADGE_DEFINITIONS.length,
  })
}
