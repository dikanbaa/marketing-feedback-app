import type { Prisma } from "@prisma/client";

export async function getFeedbackRecipientIds(
  tx: Prisma.TransactionClient,
  args: {
    feedbackId: string;
    authorId: string;
    actorUserId: string;
  }
): Promise<string[]> {
  const watchers = await tx.feedbackWatcher.findMany({
    where: { feedbackId: args.feedbackId },
    select: { userId: true },
  });

  return Array.from(
    new Set([args.authorId, ...watchers.map((w) => w.userId)]).values()
  ).filter((id) => id !== args.actorUserId);
}

