import type { Prisma, PrismaClient } from "@prisma/client";

import { BADGE_DEFINITIONS, POINTS } from "./rules";

type DbClient = PrismaClient | Prisma.TransactionClient;

type StatsDelta = {
  userId: string;
  pointsDelta: number;
  voteDelta?: number;
  commentDelta?: number;
  ideaDelta?: number;
  successDelta?: number;
  releaseReadDelta?: number;
};

const USER_STATS_SELECT = {
  totalPoints: true,
  voteCount: true,
  commentCount: true,
  ideaCount: true,
  successCount: true,
  releaseReadCount: true,
};

type UserStatsSnapshot = {
  totalPoints: number;
  voteCount: number;
  commentCount: number;
  ideaCount: number;
  successCount: number;
  releaseReadCount: number;
};

async function buildSeedData(db: DbClient, userId: string) {
  const [voteCount, commentCount, ideaCount, successCount, releaseReadCount] =
    await Promise.all([
      db.vote.count({ where: { userId, value: 1 } }),
      db.comment.count({ where: { userId } }),
      db.feedback.count({
        where: { authorId: userId, type: { not: "SUCCESS" } },
      }),
      db.feedback.count({
        where: { authorId: userId, type: "SUCCESS" },
      }),
      db.releaseRead.count({ where: { userId } }),
    ]);

  const totalPoints =
    voteCount * POINTS.vote +
    commentCount * POINTS.comment +
    ideaCount * POINTS.idea +
    successCount * POINTS.success +
    releaseReadCount * POINTS.releaseRead;

  return {
    userId,
    totalPoints,
    voteCount,
    commentCount,
    ideaCount,
    successCount,
    releaseReadCount,
  };
}

async function ensureUserStats(db: DbClient, userId: string) {
  const existing = await db.userStats.findUnique({
    where: { userId },
    select: USER_STATS_SELECT,
  });
  if (existing) return existing;

  const seedData = await buildSeedData(db, userId);
  return db.userStats.upsert({
    where: { userId },
    create: seedData,
    update: {},
    select: USER_STATS_SELECT,
  });
}

async function awardBadges(
  db: DbClient,
  userId: string,
  stats: UserStatsSnapshot
) {
  const earned = BADGE_DEFINITIONS.filter(
    (badge) => stats[badge.metric] >= badge.threshold
  ).map((badge) => badge.key);

  if (earned.length === 0) return;

  const existing = await db.userBadge.findMany({
    where: { userId, badgeKey: { in: earned } },
    select: { badgeKey: true },
  });

  const existingKeys = new Set(existing.map((record) => record.badgeKey));
  const newBadgeKeys = earned.filter((badgeKey) => !existingKeys.has(badgeKey));

  if (newBadgeKeys.length === 0) return;

  await db.userBadge.createMany({
    data: newBadgeKeys.map((badgeKey) => ({ userId, badgeKey })),
    skipDuplicates: true,
  });

  await db.notification.createMany({
    data: newBadgeKeys.map((badgeKey) => ({
      userId,
      type: "BADGE_EARNED",
      badgeKey,
    })),
    skipDuplicates: true,
  });
}

export async function applyGamificationEvent(db: DbClient, input: StatsDelta) {
  const {
    userId,
    pointsDelta,
    voteDelta = 0,
    commentDelta = 0,
    ideaDelta = 0,
    successDelta = 0,
    releaseReadDelta = 0,
  } = input;

  const existing = await db.userStats.findUnique({
    where: { userId },
    select: USER_STATS_SELECT,
  });

  if (!existing) {
    const seeded = await ensureUserStats(db, userId);
    await awardBadges(db, userId, seeded);
    return seeded;
  }

  const updated = await db.userStats.update({
    where: { userId },
    data: {
      totalPoints: { increment: pointsDelta },
      voteCount: { increment: voteDelta },
      commentCount: { increment: commentDelta },
      ideaCount: { increment: ideaDelta },
      successCount: { increment: successDelta },
      releaseReadCount: { increment: releaseReadDelta },
    },
    select: USER_STATS_SELECT,
  });

  await awardBadges(db, userId, updated);
  return updated;
}
