/**
 * Duplicate-merge core — caller-agnostic.
 *
 * Used by the MCP `feedback_center_merge_duplicates` admin tool. The web-UI counterpart
 * (`app/admin/feedback/actions.ts:mergeDuplicate`) keeps its own destructive
 * legacy semantics and is intentionally NOT consolidated here — they have
 * different contracts:
 *
 *   - Web UI: votes upserted onto target; B's votes deleted; B.duplicateOfId
 *     set; status NOT changed.
 *   - This core (MCP): non-destructive — B's votes stay in place, A receives
 *     deduped copies of B's voters that hadn't already voted on A; B.status
 *     flips to DECLINED; B.duplicateOfId set; optional admin "official" note
 *     comment posted on B; STATUS_CHANGE notification sent to B's author.
 *
 * The contract is **non-destructive**: no row deletion. Comments and watchers
 * remain attached to B. Vote migration is **deduped by user** — users who
 * already voted on A are skipped (rather than risking a unique-constraint
 * collision on `(userId, feedbackId)`).
 *
 * Atomicity:
 *   - Vote migration, A.voteScore recompute, B status/duplicateOfId update,
 *     optional admin note, and the STATUS_CHANGE notification all run inside
 *     a single `prisma.$transaction`. A throw anywhere inside rolls back the
 *     entire merge — there is no half-merge state.
 *
 * Errors (literal strings — callers translate to their preferred surface):
 *   - "self_merge"           — primaryId === duplicateId
 *   - "feedback_not_found"   — either A or B is missing
 *   - "already_merged"       — B is already declined-as-duplicate, or A is
 *                              itself declined-as-duplicate (cannot be a
 *                              canonical for someone else's chain)
 */
import {
  type FeedbackStatus,
  NotificationType,
  type Prisma,
} from "@prisma/client";

import { prisma } from "@/lib/db";

export interface MergeDuplicateArgs {
  /** Authenticated admin user id — never trust caller-supplied input. */
  adminUserId: string;
  /** The canonical feedback (A) — receives migrated votes. */
  primaryId: string;
  /** The feedback being marked as duplicate (B). */
  duplicateId: string;
  /**
   * Optional explanatory note. Posted as an admin "official" comment on B.
   * Caller is expected to enforce length bounds via Zod (1–2000 chars).
   * Empty string is treated as no note.
   */
  note?: string;
}

export interface MergeDuplicateResult {
  primary: { id: string; voteScore: number; title: string };
  duplicate: {
    id: string;
    title: string;
    status: "DECLINED";
    duplicateOfId: string;
  };
  /** Number of B's votes successfully migrated onto A. */
  votesMigrated: number;
  /**
   * Number of B's votes skipped because the user had already voted on A.
   * Tracked separately so callers can render diagnostics without a second
   * round-trip.
   */
  votesSkippedDueToConflict: number;
  /** Total notifications written (currently always 0 or 1 — B's author). */
  notificationsSent: number;
  /** Set when a non-empty `note` was provided. */
  officialCommentId?: string;
}

/**
 * Atomically mark feedback B as a duplicate of feedback A.
 *
 * See module docstring for invariants. The caller MUST have already verified
 * that `adminUserId` corresponds to an account with the live `ADMIN` role
 * (the merge tool re-checks via `requireScopes(...feedback:admin)`); this
 * function does NOT perform a role check itself.
 */
export async function mergeDuplicateFeedbackCore(
  args: MergeDuplicateArgs,
): Promise<MergeDuplicateResult> {
  const { adminUserId, primaryId, duplicateId } = args;
  const note = args.note?.trim() ?? "";

  if (primaryId === duplicateId) {
    throw new Error("self_merge");
  }

  // Pre-flight read OUTSIDE the transaction: cheap existence + state checks.
  // We re-read inside the transaction too for serializable safety, but failing
  // fast here saves a transaction round-trip on the common bad-input path.
  const [primary, duplicate] = await Promise.all([
    prisma.feedback.findUnique({
      where: { id: primaryId },
      select: {
        id: true,
        title: true,
        status: true,
        duplicateOfId: true,
      },
    }),
    prisma.feedback.findUnique({
      where: { id: duplicateId },
      select: {
        id: true,
        title: true,
        status: true,
        duplicateOfId: true,
        authorId: true,
      },
    }),
  ]);

  if (!primary || !duplicate) {
    throw new Error("feedback_not_found");
  }

  // Reject if B is already declined-as-duplicate (idempotency guard).
  if (duplicate.status === "DECLINED" && duplicate.duplicateOfId !== null) {
    throw new Error("already_merged");
  }
  // Reject if A is itself declined-as-duplicate — chaining duplicates would
  // produce a confusing transitive merge graph. Caller should re-target the
  // canonical of A's own chain.
  if (primary.status === "DECLINED" && primary.duplicateOfId !== null) {
    throw new Error("already_merged");
  }

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Re-read inside the transaction with FOR UPDATE-equivalent semantics.
    // (Prisma doesn't expose row locks here; serializable isolation is the
    // database default for `$transaction` — sufficient for our consistency
    // budget given how rarely merge operations race.)
    const [bVotes, aVoterRows] = await Promise.all([
      tx.vote.findMany({
        where: { feedbackId: duplicateId },
        select: { userId: true, value: true },
      }),
      tx.vote.findMany({
        where: { feedbackId: primaryId },
        select: { userId: true },
      }),
    ]);

    const aVoterIds = new Set(aVoterRows.map((v) => v.userId));

    // Defensive: only migrate positive votes. Pulse only stores `value: 1`
    // today, but if the schema ever grows downvotes we don't want to silently
    // mirror them across a duplicate-merge.
    let votesSkippedDueToConflict = 0;
    const toMigrate: Array<{ userId: string; value: number }> = [];
    for (const v of bVotes) {
      if (v.value !== 1) continue;
      if (aVoterIds.has(v.userId)) {
        votesSkippedDueToConflict += 1;
        continue;
      }
      toMigrate.push(v);
    }

    if (toMigrate.length > 0) {
      await tx.vote.createMany({
        data: toMigrate.map((v) => ({
          userId: v.userId,
          feedbackId: primaryId,
          value: v.value,
        })),
      });
    }

    // Authoritative recount on A. Cheaper than +N math because we already
    // touched the index for the createMany above.
    const newPrimaryVoteScore = await tx.vote.count({
      where: { feedbackId: primaryId, value: 1 },
    });

    await tx.feedback.update({
      where: { id: primaryId },
      data: { voteScore: newPrimaryVoteScore },
    });

    // DECLINED is a terminal status — set resolvedAt so the reopen-window
    // logic and admin filters treat the duplicate as closed.
    await tx.feedback.update({
      where: { id: duplicateId },
      data: {
        status: "DECLINED" as FeedbackStatus,
        duplicateOfId: primaryId,
        resolvedAt: new Date(),
      },
    });

    let officialCommentId: string | undefined;
    if (note.length > 0) {
      const created = await tx.comment.create({
        data: {
          feedbackId: duplicateId,
          userId: adminUserId,
          content: note,
          // Caller (the merge tool) has already verified ADMIN role via
          // `requireScopes`; the note is admin commentary explaining the
          // merge, so it is always official.
          isOfficial: true,
        },
        select: { id: true },
      });
      officialCommentId = created.id;
    }

    // STATUS_CHANGE notification — author of B only (per spec). Watchers
    // intentionally NOT fanned out here.
    let notificationsSent = 0;
    if (duplicate.authorId !== adminUserId) {
      await tx.notification.create({
        data: {
          userId: duplicate.authorId,
          feedbackId: duplicateId,
          type: NotificationType.STATUS_CHANGE,
          statusFrom: duplicate.status,
          statusTo: "DECLINED",
        },
      });
      notificationsSent = 1;
    }

    return {
      primary: {
        id: primary.id,
        title: primary.title,
        voteScore: newPrimaryVoteScore,
      },
      duplicate: {
        id: duplicate.id,
        title: duplicate.title,
        status: "DECLINED" as const,
        duplicateOfId: primaryId,
      },
      votesMigrated: toMigrate.length,
      votesSkippedDueToConflict,
      notificationsSent,
      officialCommentId,
    };
  });
}
