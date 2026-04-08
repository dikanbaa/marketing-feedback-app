import type { Prisma, FeedbackType, FeedbackStatus } from "@prisma/client";

import type {
  ExternalComment,
  ExternalFeedbackItem,
} from "./types";

// ═══════════════════════════════════════════════════════════
// Query Builders
// ═══════════════════════════════════════════════════════════

/**
 * Builds a Prisma where clause from query filter parameters.
 * Supports filtering by platform, type, status, since date, and search text.
 *
 * The `since` filter uses OR logic to check:
 * - feedback.updatedAt >= since
 * - comments.createdAt >= since
 * - votes.createdAt >= since
 *
 * This is necessary because Prisma @updatedAt only fires on direct row edits,
 * not when related records (comments, votes) are created.
 */
export function buildFeedbackWhere(filters: {
  platform?: string;
  type?: string;
  status?: string;
  since?: string;
  search?: string;
}): Prisma.FeedbackWhereInput {
  const where: Prisma.FeedbackWhereInput = {};

  if (filters.platform) {
    where.platform = { slug: filters.platform };
  }

  if (filters.type) {
    where.type = filters.type as FeedbackType;
  }

  if (filters.status) {
    where.status = filters.status as FeedbackStatus;
  }

  // Use AND to combine search and since filters so they don't conflict
  const andConditions: Prisma.FeedbackWhereInput[] = [];

  if (filters.search) {
    andConditions.push({
      OR: [
        { title: { contains: filters.search, mode: "insensitive" } },
        { description: { contains: filters.search, mode: "insensitive" } },
      ],
    });
  }

  if (filters.since) {
    const sinceDate = new Date(filters.since);
    andConditions.push({
      OR: [
        { updatedAt: { gte: sinceDate } },
        { comments: { some: { createdAt: { gte: sinceDate } } } },
        { votes: { some: { createdAt: { gte: sinceDate } } } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

/**
 * Computes the last activity date for a feedback item.
 * Returns the maximum of:
 * - feedback.updatedAt
 * - latest comment.createdAt
 * - latest vote.createdAt
 */
export function computeLastActivityAt(feedback: {
  updatedAt: Date;
  comments?: Array<{ createdAt: Date }>;
  votes?: Array<{ createdAt: Date }>;
}): Date {
  let lastActivity = feedback.updatedAt;

  if (feedback.comments && feedback.comments.length > 0) {
    const latestComment = feedback.comments.reduce((max: Date, comment) =>
        comment.createdAt > max ? comment.createdAt : max,
      feedback.updatedAt
    );
    if (latestComment > lastActivity) {
      lastActivity = latestComment;
    }
  }

  if (feedback.votes && feedback.votes.length > 0) {
    const latestVote = feedback.votes.reduce((max: Date, vote) =>
        vote.createdAt > max ? vote.createdAt : max,
      feedback.updatedAt
    );
    if (latestVote > lastActivity) {
      lastActivity = latestVote;
    }
  }

  return lastActivity;
}

/**
 * Maps a Prisma feedback result to an ExternalFeedbackItem.
 * Strips PII (email addresses) and formats dates as ISO strings.
 */
export function toExternalFeedback(feedback: Record<string, unknown>): ExternalFeedbackItem {
  const lastActivityAt = computeLastActivityAt({
    updatedAt: feedback.updatedAt as Date,
    comments: (feedback.comments || []) as { createdAt: Date }[],
    votes: (feedback.votes || []) as { createdAt: Date }[],
  });

  const feedbackLabels = (feedback.feedbackLabels || []) as { label: { name: string } }[];
  const labels = feedbackLabels.map(
    (fl) => fl.label.name
  );

  const platform = feedback.platform as { slug: string; name: string };
  const author = feedback.author as { name: string | null };
  const comments = feedback.comments as unknown[] | undefined;

  return {
    id: feedback.id as string,
    title: feedback.title as string,
    description: feedback.description as string,
    type: feedback.type as string,
    status: feedback.status as string,
    voteScore: feedback.voteScore as number,
    platformSlug: platform.slug,
    platformName: platform.name,
    authorName: author.name || "Anonymous",
    labels,
    commentCount: comments?.length || 0,
    createdAt: (feedback.createdAt as Date).toISOString(),
    updatedAt: (feedback.updatedAt as Date).toISOString(),
    lastActivityAt: lastActivityAt.toISOString(),
  };
}

/**
 * Maps a Prisma comment result to an ExternalComment.
 * Strips PII (email addresses) and formats dates as ISO strings.
 */
export function toExternalComment(comment: Record<string, unknown>): ExternalComment {
  const user = comment.user as { name: string | null };
  return {
    id: comment.id as string,
    content: comment.content as string,
    authorName: user.name || "Anonymous",
    isOfficial: comment.isOfficial as boolean,
    createdAt: (comment.createdAt as Date).toISOString(),
  };
}
