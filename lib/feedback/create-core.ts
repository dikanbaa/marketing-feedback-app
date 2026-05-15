/**
 * Core feedback-creation logic — caller-agnostic.
 *
 * Extracted from `app/platforms/[slug]/submit/actions.ts` so both the web-UI
 * server action and the MCP `feedback_center_create_feedback` tool share a single
 * source of truth for:
 *   - Prisma transaction (feedback row + mention notifications + auto-watch
 *     + gamification)
 *   - Optional AI categorization for `OTHER` type
 *   - Optional duplicate detection against the platform's recent items
 *   - Optional label resolution (unknown names dropped silently)
 *
 * Contract:
 *   - `userId` is taken from the authenticated session/PAT — never from input.
 *   - The caller is responsible for revalidating any Next.js caches and any
 *     `redirect()` after success.
 *   - Side effects (gamification, notifications, auto-watch) ALWAYS fire on
 *     a `created` outcome — exactly matching the original web-UI behaviour.
 *   - On `duplicate` outcome (similarity above threshold and `forceCreate=false`),
 *     no row is created and no side effects fire — caller can render a
 *     friendly suggestion.
 *
 * AI calls (`detectDuplicates`, `suggestFeedbackType`) are guarded by
 *   - `skipAi` flag (set true in tests)
 *   - presence of `OPENAI_API_KEY` / equivalent — if the upstream LLM client
 *     throws, we swallow the error and proceed without categorization /
 *     dup-detection so creation never fails on a flaky LLM dependency.
 */

import type { Prisma } from "@prisma/client";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { computeLastActivityAt } from "@/lib/external/queries";
import type { ExternalFeedbackItem } from "@/lib/external/types";
import type { FeedbackType } from "@/lib/feedback/types";
import { watchFeedback } from "@/lib/feedback/watchers";
import type { SuccessSubtype } from "@/lib/feedback/success-subtype";
import type {
  AttachmentUpload,
  ScreenshotUpload,
} from "@/lib/feedback/uploads";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { suggestFeedbackType } from "@/lib/llm/categorization";
import { detectDuplicates } from "@/lib/llm/duplicate-detection";
import { getPlatformBySlug } from "@/lib/platforms/queries";

/**
 * Confidence threshold above which a candidate is treated as a "likely
 * duplicate" by the MCP tool. Web UI shows all suggestions; MCP only blocks
 * on high-confidence matches so it doesn't get in the way of legitimate
 * follow-up reports.
 */
export const DUPLICATE_CONFIDENCE_THRESHOLD = 0.7;

/** Maximum candidate rows fed to the LLM dup-detector per check. */
const DUP_CANDIDATE_LIMIT = 50;

/** Maximum labels accepted in a single call. Surfaces silly inputs early. */
const MAX_LABELS = 10;

export type CreateFeedbackCoreArgs = {
  /** Authenticated user creating the feedback. NEVER read from input. */
  userId: string;
  /** Platform slug (URL-safe). */
  platformSlug: string;
  /** Feedback type. May be overridden by AI when set to `OTHER` and `!skipAi`. */
  type: FeedbackType;
  title: string;
  description: string;
  /** Required when type === "SUCCESS"; ignored otherwise. Defaults to SUCCESS_STORY. */
  successSubtype?: SuccessSubtype | null;
  /** Free-form label names. Unknown names are silently dropped. */
  labelNames?: string[];
  /** Web-only: pre-processed screenshot uploads. MCP tool never passes these. */
  screenshots?: ScreenshotUpload[];
  /** Web-only: pre-processed attachment uploads. MCP tool never passes these. */
  attachments?: AttachmentUpload[];
  /**
   * User ids to notify with `MENTION`. Caller must have already filtered out
   * `userId` itself. Web-only; MCP tool never passes these in v1.
   */
  mentionIds?: string[];
  /** Skip the dup-detection guard. */
  forceCreate?: boolean;
  /** Skip every LLM call. Tests should pass `true`. */
  skipAi?: boolean;
};

export type CreateFeedbackCoreSuccess = {
  kind: "created";
  feedback: ExternalFeedbackItem;
  gamification: {
    pointsDelta: number;
    isSuccess: boolean;
  };
  /** Label names that were silently dropped because the platform doesn't have them. */
  droppedLabels: string[];
  /** True when AI categorization changed the original `type`. */
  typeWasInferred: boolean;
};

export type CreateFeedbackCoreDuplicate = {
  kind: "duplicate";
  existing: ExternalFeedbackItem;
  similarity: number;
  reason: string;
};

export type CreateFeedbackCoreResult =
  | CreateFeedbackCoreSuccess
  | CreateFeedbackCoreDuplicate;

export class CreateFeedbackCoreError extends Error {
  constructor(
    public readonly code: "platform_not_found",
    message?: string,
  ) {
    super(message ?? code);
    this.name = "CreateFeedbackCoreError";
  }
}

/** Selector that yields enough fields to project an ExternalFeedbackItem. */
const EXTERNAL_FEEDBACK_SELECT = {
  id: true,
  title: true,
  description: true,
  type: true,
  status: true,
  voteScore: true,
  createdAt: true,
  updatedAt: true,
  platform: { select: { slug: true, name: true } },
  author: { select: { name: true } },
  feedbackLabels: {
    select: { label: { select: { name: true } } },
  },
  comments: {
    select: { createdAt: true },
    orderBy: { createdAt: "desc" } as const,
  },
  votes: {
    select: { createdAt: true },
    orderBy: { createdAt: "desc" } as const,
  },
  _count: { select: { comments: true } },
} satisfies Prisma.FeedbackSelect;

type FeedbackRow = Prisma.FeedbackGetPayload<{ select: typeof EXTERNAL_FEEDBACK_SELECT }>;

function rowToExternal(row: FeedbackRow): ExternalFeedbackItem {
  const lastActivityAt = computeLastActivityAt({
    updatedAt: row.updatedAt,
    comments: row.comments,
    votes: row.votes,
  });

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    status: row.status,
    voteScore: row.voteScore,
    platformSlug: row.platform.slug,
    platformName: row.platform.name,
    authorName: row.author.name ?? "Anonymous",
    labels: row.feedbackLabels.map((fl) => fl.label.name),
    commentCount: row._count.comments,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    lastActivityAt: lastActivityAt.toISOString(),
  };
}

/**
 * Best-effort AI categorization. Swallows errors so a flaky LLM never blocks
 * creation. Returns `null` when no inference was performed (caller keeps the
 * original type).
 */
async function maybeInferType(args: {
  type: FeedbackType;
  title: string;
  description: string;
  skipAi: boolean;
}): Promise<FeedbackType | null> {
  if (args.skipAi || args.type !== "OTHER") return null;
  try {
    const inferred = await suggestFeedbackType({
      title: args.title,
      description: args.description,
    });
    if (inferred && inferred !== "OTHER") return inferred;
  } catch {
    // intentional swallow — don't fail creation on flaky LLM
  }
  return null;
}

/**
 * Best-effort duplicate detection. Returns the highest-confidence candidate
 * above threshold, or `null` if none found / LLM unavailable.
 */
async function maybeDetectDuplicate(args: {
  platformId: string;
  title: string;
  description: string;
  skipAi: boolean;
  forceCreate: boolean;
}): Promise<{ id: string; confidence: number; reason: string } | null> {
  if (args.skipAi || args.forceCreate) return null;

  const candidates = await prisma.feedback.findMany({
    where: { platformId: args.platformId, duplicateOfId: null },
    orderBy: { createdAt: "desc" },
    take: DUP_CANDIDATE_LIMIT,
    select: { id: true, title: true, description: true },
  });

  if (candidates.length === 0) return null;

  let suggestions: Array<{ id: string; confidence: number; reason: string }>;
  try {
    suggestions = await detectDuplicates({
      title: args.title,
      description: args.description,
      candidates,
    });
  } catch {
    return null;
  }

  const above = suggestions
    .filter((s) => s.confidence >= DUPLICATE_CONFIDENCE_THRESHOLD)
    .sort((a, b) => b.confidence - a.confidence);

  return above[0] ?? null;
}

/**
 * Resolve label names to existing label ids on the platform. Unknown names
 * are returned in `dropped`. Limited to MAX_LABELS to keep payloads bounded.
 */
async function resolveLabels(
  platformId: string,
  names: string[],
): Promise<{ ids: string[]; dropped: string[] }> {
  const trimmed = Array.from(
    new Set(names.map((n) => n.trim()).filter((n) => n.length > 0)),
  ).slice(0, MAX_LABELS);

  if (trimmed.length === 0) return { ids: [], dropped: [] };

  const found = await prisma.label.findMany({
    where: { platformId, name: { in: trimmed } },
    select: { id: true, name: true },
  });

  const foundNames = new Set(found.map((l) => l.name));
  const dropped = trimmed.filter((n) => !foundNames.has(n));

  return { ids: found.map((l) => l.id), dropped };
}

/**
 * Create a new feedback item, mirroring the web-UI flow exactly:
 *   1. Resolve platform.
 *   2. (Optional) AI categorize when type is OTHER.
 *   3. (Optional) Detect duplicates; bail with `kind: "duplicate"` when found.
 *   4. Resolve labels (unknowns dropped).
 *   5. In a single transaction:
 *      - create the feedback row
 *      - attach labels via FeedbackLabel rows
 *      - emit MENTION notifications (none in v1; reserved for future)
 *      - auto-watch the new feedback for the author
 *      - apply gamification stats (`POINTS.success` for SUCCESS, `POINTS.idea` else)
 *   6. Project the row to ExternalFeedbackItem and return.
 */
export async function createFeedbackCore(
  args: CreateFeedbackCoreArgs,
): Promise<CreateFeedbackCoreResult> {
  const platform = await getPlatformBySlug(args.platformSlug, {
    id: true,
    slug: true,
    name: true,
  });
  if (!platform) {
    throw new CreateFeedbackCoreError("platform_not_found");
  }

  const skipAi = args.skipAi ?? false;
  const forceCreate = args.forceCreate ?? false;

  const inferredType = await maybeInferType({
    type: args.type,
    title: args.title,
    description: args.description,
    skipAi,
  });
  const finalType: FeedbackType = inferredType ?? args.type;
  const typeWasInferred = inferredType !== null;

  const dup = await maybeDetectDuplicate({
    platformId: platform.id,
    title: args.title,
    description: args.description,
    skipAi,
    forceCreate,
  });

  if (dup) {
    const existingRow = await prisma.feedback.findUnique({
      where: { id: dup.id },
      select: EXTERNAL_FEEDBACK_SELECT,
    });
    if (existingRow) {
      return {
        kind: "duplicate",
        existing: rowToExternal(existingRow),
        similarity: dup.confidence,
        reason: dup.reason,
      };
    }
    // If the candidate vanished (rare race), proceed with create.
  }

  const { ids: labelIds, dropped: droppedLabels } = await resolveLabels(
    platform.id,
    args.labelNames ?? [],
  );

  const successSubtype =
    finalType === "SUCCESS"
      ? (args.successSubtype ?? "SUCCESS_STORY")
      : null;
  const isSuccess = finalType === "SUCCESS";
  const pointsDelta = isSuccess ? POINTS.success : POINTS.idea;

  const feedbackRow = await prisma.$transaction(async (tx) => {
    const created = await tx.feedback.create({
      data: {
        title: args.title,
        description: args.description,
        type: finalType,
        successSubtype,
        platformId: platform.id,
        authorId: args.userId,
        screenshots:
          args.screenshots && args.screenshots.length > 0
            ? { create: args.screenshots }
            : undefined,
        attachments:
          args.attachments && args.attachments.length > 0
            ? { create: args.attachments }
            : undefined,
        feedbackLabels:
          labelIds.length > 0
            ? {
                create: labelIds.map((labelId) => ({ labelId })),
              }
            : undefined,
      },
      select: { id: true },
    });

    if (args.mentionIds && args.mentionIds.length > 0) {
      await tx.notification.createMany({
        data: args.mentionIds.map((userId) => ({
          userId,
          feedbackId: created.id,
          type: NotificationType.MENTION,
        })),
      });
    }

    await watchFeedback(tx, { feedbackId: created.id, userId: args.userId });

    await applyGamificationEvent(tx, {
      userId: args.userId,
      pointsDelta,
      successDelta: isSuccess ? 1 : 0,
      ideaDelta: isSuccess ? 0 : 1,
    });

    return tx.feedback.findUniqueOrThrow({
      where: { id: created.id },
      select: EXTERNAL_FEEDBACK_SELECT,
    });
  });

  return {
    kind: "created",
    feedback: rowToExternal(feedbackRow),
    gamification: { pointsDelta, isSuccess },
    droppedLabels,
    typeWasInferred,
  };
}
