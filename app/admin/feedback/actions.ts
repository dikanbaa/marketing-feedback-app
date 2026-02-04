"use server";

import { z } from "zod";
import { NotificationType } from "@prisma/client";

import { createServerAction } from "@/lib/actions/create-server-action";
import { prisma } from "@/lib/db";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { buildGithubIssueBody, createGithubIssue } from "@/lib/github";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";
import { commentContentSchema, feedbackIdSchema, mentionIdsSchema } from "@/lib/validations/schemas";

const MAX_SCREENSHOTS = 5;
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

type ScreenshotCreateInput = {
  filename: string;
  mimeType: string;
  data: Buffer<ArrayBuffer>;
  size: number;
};

function parseMentionIds(rawValue: FormDataEntryValue | null) {
  if (typeof rawValue !== "string" || rawValue.trim().length === 0) return [];
  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((id) => String(id)).filter(Boolean)));
  } catch {
    return [];
  }
}

async function processScreenshots(formData: FormData) {
  const files = formData.getAll("screenshots");
  const screenshots: ScreenshotCreateInput[] = [];

  for (const file of files.slice(0, MAX_SCREENSHOTS)) {
    if (!(file instanceof File) || file.size === 0) continue;
    if (!ALLOWED_TYPES.includes(file.type)) continue;
    if (file.size > MAX_SIZE) continue;

    const buffer = Buffer.from(await file.arrayBuffer()) as Buffer<ArrayBuffer>;
    screenshots.push({
      filename: file.name,
      mimeType: file.type,
      data: buffer,
      size: file.size,
    });
  }

  return screenshots;
}

function parseCommentFormData(formData: FormData) {
  return {
    feedbackId: String(formData.get("feedbackId") ?? ""),
    content: String(formData.get("content") ?? ""),
    isOfficial: formData.get("isOfficial") === "on",
    mentionIds: parseMentionIds(formData.get("mentions")),
  };
}

const statusSchema = z.enum([
  "NEW",
  "UNDER_REVIEW",
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
]);

const updateFeedbackStatusSchema = z.object({
  feedbackId: feedbackIdSchema,
  status: statusSchema,
});

export const updateFeedbackStatus = createServerAction({
  auth: "admin",
  schema: updateFeedbackStatusSchema,
  onInvalidRedirect: (input: z.infer<typeof updateFeedbackStatusSchema>) =>
    `/admin/feedback/${input.feedbackId}?error=invalid`,
  handler: async ({ session, input }) => {
    const feedback = await prisma.feedback.findUnique({
      where: { id: input.feedbackId },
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
      return { redirectTo: `/admin/feedback/${input.feedbackId}?error=invalid` };
    }

    const shouldCreateIssues =
      input.status === "PLANNED" && feedback.status !== "PLANNED";
    const statusChanged = feedback.status !== input.status;

    await prisma.$transaction(async (tx) => {
      await tx.feedback.update({
        where: { id: input.feedbackId },
        data: { status: input.status },
      });

      if (statusChanged) {
        const recipientIds = await getFeedbackRecipientIds(tx, {
          feedbackId: input.feedbackId,
          authorId: feedback.authorId,
          actorUserId: session.user.id,
        });

        if (recipientIds.length > 0) {
          await tx.notification.createMany({
            data: recipientIds.map((userId) => ({
              userId,
              feedbackId: input.feedbackId,
              type: NotificationType.STATUS_CHANGE,
              statusFrom: feedback.status,
              statusTo: input.status,
            })),
          });
        }
      }
    });

    if (shouldCreateIssues) {
      const platformRepos = await prisma.platformGithubRepo.findMany({
        where: { platformId: feedback.platformId },
        select: { id: true, owner: true, repo: true },
      });

      if (platformRepos.length > 0) {
        const existingRepoIds = new Set(
          feedback.githubIssues.map((issue) => issue.platformGithubRepoId)
        );

        for (const repo of platformRepos) {
          if (existingRepoIds.has(repo.id)) continue;

          const result = await createGithubIssue({
            owner: repo.owner,
            repo: repo.repo,
            title: feedback.title,
            body: buildGithubIssueBody({
              platformName: feedback.platform.name,
              feedbackId: feedback.id,
              description: feedback.description,
            }),
          });

          if (!result) continue;

          await prisma.feedbackGithubIssue.create({
            data: {
              feedbackId: feedback.id,
              platformGithubRepoId: repo.id,
              githubIssueNumber: result.number,
              githubIssueUrl: result.url,
            },
          });
        }
      }
    }

    return {
      revalidatePaths: [
        `/feedback/${input.feedbackId}`,
        `/admin/feedback/${input.feedbackId}`,
        "/admin/feedback",
      ],
      redirectTo: `/admin/feedback/${input.feedbackId}`,
    };
  },
});

const mergeDuplicateSchema = z.object({
  sourceFeedbackId: feedbackIdSchema,
  targetFeedbackId: feedbackIdSchema,
});

export const mergeDuplicate = createServerAction({
  auth: "admin",
  schema: mergeDuplicateSchema,
  onInvalidRedirect: (input: z.infer<typeof mergeDuplicateSchema>) =>
    `/admin/feedback/${input.sourceFeedbackId}?error=invalid`,
  handler: async ({ input }) => {
    const { sourceFeedbackId, targetFeedbackId } = input;
    if (sourceFeedbackId === targetFeedbackId) {
      return { redirectTo: `/admin/feedback/${sourceFeedbackId}?error=self_merge` };
    }

    await prisma.$transaction(async (tx) => {
      const [source, target] = await Promise.all([
        tx.feedback.findUnique({
          where: { id: sourceFeedbackId },
          select: { id: true, platformId: true },
        }),
        tx.feedback.findUnique({
          where: { id: targetFeedbackId },
          select: { id: true, platformId: true },
        }),
      ]);

      if (!source || !target) throw new Error("Feedback not found");
      if (source.platformId !== target.platformId) throw new Error("Platform mismatch");

      const sourceVotes = await tx.vote.findMany({
        where: { feedbackId: sourceFeedbackId },
        select: { userId: true, value: true },
      });

      for (const v of sourceVotes) {
        await tx.vote.upsert({
          where: {
            userId_feedbackId: { userId: v.userId, feedbackId: targetFeedbackId },
          },
          update: {},
          create: { userId: v.userId, feedbackId: targetFeedbackId, value: v.value },
        });
      }

      await tx.vote.deleteMany({ where: { feedbackId: sourceFeedbackId } });

      await tx.feedback.update({
        where: { id: sourceFeedbackId },
        data: { duplicateOfId: targetFeedbackId },
      });

      const [targetLikes, sourceLikes] = await Promise.all([
        tx.vote.count({ where: { feedbackId: targetFeedbackId, value: 1 } }),
        tx.vote.count({ where: { feedbackId: sourceFeedbackId, value: 1 } }),
      ]);

      await Promise.all([
        tx.feedback.update({
          where: { id: targetFeedbackId },
          data: { voteScore: targetLikes },
        }),
        tx.feedback.update({
          where: { id: sourceFeedbackId },
          data: { voteScore: sourceLikes },
        }),
      ]);
    });

    return {
      revalidatePaths: [
        `/admin/feedback/${sourceFeedbackId}`,
        `/admin/feedback/${targetFeedbackId}`,
        "/admin/feedback",
        `/feedback/${sourceFeedbackId}`,
        `/feedback/${targetFeedbackId}`,
      ],
      redirectTo: `/admin/feedback/${sourceFeedbackId}`,
    };
  },
});

const clearDuplicateSchema = z.object({
  feedbackId: feedbackIdSchema,
});

export const clearDuplicate = createServerAction({
  auth: "admin",
  schema: clearDuplicateSchema,
  onInvalidRedirect: () => "/admin/feedback",
  handler: async ({ input }) => {
    await prisma.feedback.update({
      where: { id: input.feedbackId },
      data: { duplicateOfId: null },
    });

    return {
      revalidatePaths: [
        `/admin/feedback/${input.feedbackId}`,
        "/admin/feedback",
        `/feedback/${input.feedbackId}`,
      ],
      redirectTo: `/admin/feedback/${input.feedbackId}`,
    };
  },
});

const commentSchema = z.object({
  feedbackId: feedbackIdSchema,
  content: commentContentSchema,
  isOfficial: z.boolean().optional(),
  mentionIds: mentionIdsSchema.optional(),
});

export const addAdminComment = createServerAction({
  auth: "admin",
  schema: commentSchema,
  parse: (formData: FormData) => parseCommentFormData(formData),
  onInvalidRedirect: (formData: FormData) =>
    `/admin/feedback/${String(formData.get("feedbackId") ?? "")}?error=comment_invalid`,
  handler: async ({ session, input }, formData: FormData) => {
    const feedback = await prisma.feedback.findUnique({
      where: { id: input.feedbackId },
      select: { authorId: true },
    });
    if (!feedback) {
      return {
        redirectTo: `/admin/feedback/${input.feedbackId}?error=comment_invalid`,
      };
    }

    const isOfficial = input.isOfficial === true;
    const screenshots = await processScreenshots(formData);
    const mentionIds = Array.from(
      new Set((input.mentionIds ?? []).map((id) => String(id)).filter(Boolean))
    ).filter((id) => id !== session.user.id);

    await prisma.$transaction(async (tx) => {
      const comment = await tx.comment.create({
        data: {
          feedbackId: input.feedbackId,
          content: input.content,
          isOfficial,
          userId: session.user.id,
        },
        select: { id: true },
      });

      if (screenshots.length > 0) {
        await tx.screenshot.createMany({
          data: screenshots.map((screenshot) => ({
            ...screenshot,
            feedbackId: input.feedbackId,
            commentId: comment.id,
          })),
        });
      }

      if (mentionIds.length > 0) {
        await tx.notification.createMany({
          data: mentionIds.map((userId) => ({
            userId,
            feedbackId: input.feedbackId,
            commentId: comment.id,
            type: NotificationType.MENTION,
          })),
        });
      }

      const recipientIds = await getFeedbackRecipientIds(tx, {
        feedbackId: input.feedbackId,
        authorId: feedback.authorId,
        actorUserId: session.user.id,
      });

      const commentRecipientIds = recipientIds.filter((id) => !mentionIds.includes(id));
      if (commentRecipientIds.length > 0) {
        await tx.notification.createMany({
          data: commentRecipientIds.map((userId) => ({
            userId,
            feedbackId: input.feedbackId,
            commentId: comment.id,
            type: NotificationType.NEW_COMMENT,
          })),
        });
      }

      await applyGamificationEvent(tx, {
        userId: session.user.id,
        pointsDelta: POINTS.comment,
        commentDelta: 1,
      });
    });

    return {
      revalidatePaths: [
        `/admin/feedback/${input.feedbackId}`,
        `/feedback/${input.feedbackId}`,
        "/leaderboard",
      ],
      redirectTo: `/admin/feedback/${input.feedbackId}`,
    };
  },
});

