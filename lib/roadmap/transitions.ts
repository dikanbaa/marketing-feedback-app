import type { FeedbackStatus } from "@prisma/client";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import {
  buildGithubIssueBody,
  createGithubIssue,
} from "@/lib/github";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";

type TransitionResult = {
  transitioned: boolean;
  githubIssuesCreated: number;
};

const TRANSITIONABLE_STATUSES: FeedbackStatus[] = ["NEW", "UNDER_REVIEW"];

/**
 * Transition a feedback item to PLANNED status.
 *
 * Performs status update, notification creation, and GitHub issue creation.
 * Designed to be called from server actions — the caller wraps in a
 * transaction if needed.
 *
 * @param feedbackId  The feedback to transition
 * @param session     Current user session (used to exclude actor from notifications)
 */
export async function transitionFeedbackToPlanned(
  feedbackId: string,
  session: { user: { id: string } }
): Promise<TransitionResult> {
  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      platformId: true,
      authorId: true,
      platform: {
        select: {
          name: true,
        },
      },
      githubIssues: { select: { platformGithubRepoId: true } },
    },
  });

  if (!feedback) {
    return { transitioned: false, githubIssuesCreated: 0 };
  }

  // Status guard — only transition from NEW or UNDER_REVIEW
  if (!TRANSITIONABLE_STATUSES.includes(feedback.status)) {
    return { transitioned: false, githubIssuesCreated: 0 };
  }

  const previousStatus = feedback.status;

  // 1. Update status to PLANNED
  await prisma.feedback.update({
    where: { id: feedbackId },
    data: { status: "PLANNED" },
  });

  // 2. Create notifications for watchers and author (excluding actor)
  await notifyStatusChange(feedbackId, feedback.authorId, session.user.id, previousStatus, "PLANNED");

  // 3. Create GitHub issues for each linked repo
  const githubIssuesCreated = await createGithubIssuesForFeedback({
    feedbackId: feedback.id,
    title: feedback.title,
    description: feedback.description,
    platformId: feedback.platformId,
    platformName: feedback.platform.name,
    existingIssueRepoIds: new Set(
      feedback.githubIssues.map((issue) => issue.platformGithubRepoId)
    ),
  });

  return { transitioned: true, githubIssuesCreated };
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function notifyStatusChange(
  feedbackId: string,
  authorId: string,
  actorUserId: string,
  statusFrom: FeedbackStatus,
  statusTo: FeedbackStatus
): Promise<void> {
  const recipientIds = await getFeedbackRecipientIds(prisma, {
    feedbackId,
    authorId,
    actorUserId,
  });

  if (recipientIds.length === 0) return;

  await prisma.notification.createMany({
    data: recipientIds.map((userId) => ({
      userId,
      feedbackId,
      type: NotificationType.STATUS_CHANGE,
      statusFrom,
      statusTo,
    })),
  });
}

async function createGithubIssuesForFeedback(input: {
  feedbackId: string;
  title: string;
  description: string;
  platformId: string;
  platformName: string;
  existingIssueRepoIds: Set<string>;
}): Promise<number> {
  const platformRepos = await prisma.platformGithubRepo.findMany({
    where: { platformId: input.platformId },
    select: { id: true, owner: true, repo: true },
  });

  if (platformRepos.length === 0) return 0;

  let created = 0;

  for (const repo of platformRepos) {
    if (input.existingIssueRepoIds.has(repo.id)) continue;

    try {
      const result = await createGithubIssue({
        owner: repo.owner,
        repo: repo.repo,
        title: input.title,
        body: buildGithubIssueBody({
          platformName: input.platformName,
          feedbackId: input.feedbackId,
          description: input.description,
        }),
      });

      if (!result) continue;

      await prisma.feedbackGithubIssue.create({
        data: {
          feedbackId: input.feedbackId,
          platformGithubRepoId: repo.id,
          githubIssueNumber: result.number,
          githubIssueUrl: result.url,
        },
      });

      created++;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unknown error";
      console.warn(
        `[roadmap-transitions] GitHub issue creation failed for ${repo.owner}/${repo.repo}: ${message}`
      );
      // Continue — don't fail the whole operation
    }
  }

  return created;
}

// ---------------------------------------------------------------------------
// Roadmap release notification (stub — extend as needed)
// ---------------------------------------------------------------------------

/**
 * Notify about a roadmap release event (published or updated).
 * Currently logs the event — extend with Notification records as requirements evolve.
 */
export async function notifyRoadmapUpdate(
  platformId: string,
  releaseId: string,
  type: "published" | "updated"
): Promise<void> {
  console.info(
    `[roadmap-transitions] release ${type}: platform=${platformId} release=${releaseId}`
  );
}