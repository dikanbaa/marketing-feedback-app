import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function watchFeedback(
  db: DbClient,
  args: { feedbackId: string; userId: string }
) {
  await db.feedbackWatcher.upsert({
    where: {
      userId_feedbackId: { userId: args.userId, feedbackId: args.feedbackId },
    },
    update: {},
    create: { userId: args.userId, feedbackId: args.feedbackId },
  });
}

export async function unwatchFeedback(
  db: DbClient,
  args: { feedbackId: string; userId: string }
) {
  await db.feedbackWatcher.deleteMany({
    where: { userId: args.userId, feedbackId: args.feedbackId },
  });
}

export async function setWatchState(
  db: DbClient,
  args: { feedbackId: string; userId: string; watching: boolean }
) {
  if (args.watching) {
    await watchFeedback(db, args);
    return;
  }

  await unwatchFeedback(db, args);
}

export async function getWatchState(
  db: DbClient,
  args: { feedbackId: string; userId?: string | null }
) {
  const [watcherCount, watching] = await Promise.all([
    db.feedbackWatcher.count({ where: { feedbackId: args.feedbackId } }),
    args.userId
      ? db.feedbackWatcher.findUnique({
          where: {
            userId_feedbackId: {
              userId: args.userId,
              feedbackId: args.feedbackId,
            },
          },
          select: { id: true },
        })
      : Promise.resolve(null),
  ]);

  return { watcherCount, isWatching: !!watching };
}

