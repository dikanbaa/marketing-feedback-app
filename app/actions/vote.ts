"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";

export async function voteOnFeedback(input: {
  feedbackId: string;
  /**
   * Kept for backward compatibility with existing callers/data structures.
   * Only `1` (like) is supported now.
   */
  value?: 1;
}) {
  const session = await requireSession();
  const { feedbackId } = input;
  const value = 1 as const;

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { authorId: true },
  });
  if (!feedback) {
    throw new Error("feedback_not_found");
  }
  if (feedback.authorId === session.user.id) {
    throw new Error("self_vote_not_allowed");
  }

  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.vote.findUnique({
      where: {
        userId_feedbackId: {
          userId: session.user.id,
          feedbackId,
        },
      },
    });

    let nextUserVote: 1 | null = 1;
    let pointsDelta = 0;
    let voteDelta = 0;

    if (!existing) {
      await tx.vote.create({
        data: {
          userId: session.user.id,
          feedbackId,
          value,
        },
      });
      pointsDelta = POINTS.vote;
      voteDelta = 1;
    } else if (existing.value === 1) {
      await tx.vote.delete({ where: { id: existing.id } });
      nextUserVote = null;
      pointsDelta = -POINTS.vote;
      voteDelta = -1;
    } else {
      await tx.vote.update({
        where: { id: existing.id },
        data: { value },
      });
    }

    const likeCount = await tx.vote.count({
      where: { feedbackId, value: 1 },
    });

    const updated = await tx.feedback.update({
      where: { id: feedbackId },
      data: { voteScore: likeCount },
      select: { voteScore: true },
    });

    const didUpdateStats = pointsDelta !== 0 || voteDelta !== 0;
    if (didUpdateStats) {
      await applyGamificationEvent(tx, {
        userId: session.user.id,
        pointsDelta,
        voteDelta,
      });
    }

    return { voteScore: updated.voteScore, userVote: nextUserVote, didUpdateStats };
  });

  if (result.didUpdateStats) {
    revalidatePath("/leaderboard");
  }
  return { voteScore: result.voteScore, userVote: result.userVote };
}

