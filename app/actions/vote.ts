"use server";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

export async function voteOnFeedback(input: {
  feedbackId: string;
  value: 1 | -1;
}) {
  const session = await requireSession();
  const { feedbackId, value } = input;

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.vote.findUnique({
      where: {
        userId_feedbackId: {
          userId: session.user.id,
          feedbackId,
        },
      },
    });

    let delta = 0;
    let nextUserVote: 1 | -1 | null = value;

    if (!existing) {
      await tx.vote.create({
        data: {
          userId: session.user.id,
          feedbackId,
          value,
        },
      });
      delta = value;
    } else if (existing.value === value) {
      await tx.vote.delete({ where: { id: existing.id } });
      delta = -value;
      nextUserVote = null;
    } else {
      await tx.vote.update({
        where: { id: existing.id },
        data: { value },
      });
      delta = value - existing.value;
    }

    const updated = await tx.feedback.update({
      where: { id: feedbackId },
      data: { voteScore: { increment: delta } },
      select: { voteScore: true },
    });

    return { voteScore: updated.voteScore, userVote: nextUserVote };
  });

  return result;
}

