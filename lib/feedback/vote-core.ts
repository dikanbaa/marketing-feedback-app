/**
 * Core voting logic — caller-agnostic.
 *
 * Extracted from `app/actions/vote.ts` so both the web-UI server action and
 * the MCP `feedback_center_vote` / `feedback_center_unvote` tools share a single source of truth
 * for the vote/unvote toggle, point delta, and gamification side-effect.
 *
 * Contract:
 *   - Toggle semantics (matches the web UI): if no vote exists, create one;
 *     if a vote already exists, remove it.
 *   - Self-voting throws `Error("self_vote_not_allowed")`.
 *   - Missing feedback throws `Error("feedback_not_found")`.
 *   - Caller is responsible for revalidating any Next.js caches and for
 *     gating with auth (`requireSession` or PAT). This module does NOT call
 *     `revalidatePath` and does NOT read the session.
 *   - Gamification stats are always updated inside the same transaction
 *     when a delta occurs, exactly as the original action did.
 */
import { prisma } from "@/lib/db";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";

export type VoteCoreResult = {
  /** Authoritative vote count after the operation. */
  voteScore: number;
  /** The caller's vote after this operation: `1` if voting, `null` if not. */
  userVote: 1 | null;
  /**
   * `true` when this call changed gamification points/counts. Callers can
   * use this to decide whether to revalidate leaderboard caches.
   */
  didUpdateStats: boolean;
};

/**
 * Apply a vote toggle for `userId` on `feedbackId`.
 *
 * Behaviour mirrors the historical web-UI action exactly so existing tests
 * and Redux state continue to work.
 */
export async function voteOnFeedbackCore(args: {
  userId: string;
  feedbackId: string;
}): Promise<VoteCoreResult> {
  const { userId, feedbackId } = args;
  const value = 1 as const;

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { authorId: true },
  });
  if (!feedback) {
    throw new Error("feedback_not_found");
  }
  if (feedback.authorId === userId) {
    throw new Error("self_vote_not_allowed");
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.vote.findUnique({
      where: {
        userId_feedbackId: {
          userId,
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
          userId,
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
        userId,
        pointsDelta,
        voteDelta,
      });
    }

    return {
      voteScore: updated.voteScore,
      userVote: nextUserVote,
      didUpdateStats,
    };
  });
}
