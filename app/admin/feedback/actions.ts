"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { buildGithubIssueBody, createGithubIssue } from "@/lib/github";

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

export async function updateFeedbackStatus(input: {
  feedbackId: string;
  status: string;
}) {
  const session = await requireAdmin();
  const parsed = z
    .object({ feedbackId: z.string().min(1), status: statusSchema })
    .safeParse(input);
  if (!parsed.success) redirect(`/admin/feedback/${input.feedbackId}?error=invalid`);

  const feedback = await prisma.feedback.findUnique({
    where: { id: parsed.data.feedbackId },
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

  if (!feedback) redirect(`/admin/feedback/${parsed.data.feedbackId}?error=invalid`);

  const shouldCreateIssues =
    parsed.data.status === "PLANNED" && feedback.status !== "PLANNED";
  const statusChanged = feedback.status !== parsed.data.status;

  await prisma.$transaction(async (tx) => {
    await tx.feedback.update({
      where: { id: parsed.data.feedbackId },
      data: { status: parsed.data.status },
    });

    if (statusChanged) {
      const watchers = await tx.feedbackWatcher.findMany({
        where: { feedbackId: parsed.data.feedbackId },
        select: { userId: true },
      });

      const recipientIds = new Set(
        [feedback.authorId, ...watchers.map((watcher) => watcher.userId)].filter(
          (id) => id !== session.user.id
        )
      );

      if (recipientIds.size > 0) {
        await tx.notification.createMany({
          data: Array.from(recipientIds).map((userId) => ({
            userId,
            feedbackId: parsed.data.feedbackId,
            type: NotificationType.STATUS_CHANGE,
            statusFrom: feedback.status,
            statusTo: parsed.data.status,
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

  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  revalidatePath(`/admin/feedback/${parsed.data.feedbackId}`);
  revalidatePath("/admin/feedback");
  redirect(`/admin/feedback/${parsed.data.feedbackId}`);
}

export async function mergeDuplicate(input: {
  sourceFeedbackId: string;
  targetFeedbackId: string;
}) {
  await requireAdmin();
  const parsed = z
    .object({
      sourceFeedbackId: z.string().min(1),
      targetFeedbackId: z.string().min(1),
    })
    .safeParse(input);
  if (!parsed.success) redirect(`/admin/feedback/${input.sourceFeedbackId}?error=invalid`);

  const { sourceFeedbackId, targetFeedbackId } = parsed.data;
  if (sourceFeedbackId === targetFeedbackId) {
    redirect(`/admin/feedback/${sourceFeedbackId}?error=self_merge`);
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

    const [targetSum, sourceSum] = await Promise.all([
      tx.vote.aggregate({
        where: { feedbackId: targetFeedbackId },
        _sum: { value: true },
      }),
      tx.vote.aggregate({
        where: { feedbackId: sourceFeedbackId },
        _sum: { value: true },
      }),
    ]);

    await Promise.all([
      tx.feedback.update({
        where: { id: targetFeedbackId },
        data: { voteScore: targetSum._sum.value ?? 0 },
      }),
      tx.feedback.update({
        where: { id: sourceFeedbackId },
        data: { voteScore: sourceSum._sum.value ?? 0 },
      }),
    ]);
  });

  revalidatePath(`/admin/feedback/${sourceFeedbackId}`);
  revalidatePath(`/admin/feedback/${targetFeedbackId}`);
  revalidatePath("/admin/feedback");
  revalidatePath(`/feedback/${sourceFeedbackId}`);
  revalidatePath(`/feedback/${targetFeedbackId}`);

  redirect(`/admin/feedback/${sourceFeedbackId}`);
}

export async function clearDuplicate(input: { feedbackId: string }) {
  await requireAdmin();
  const parsed = z.object({ feedbackId: z.string().min(1) }).safeParse(input);
  if (!parsed.success) redirect("/admin/feedback");

  await prisma.feedback.update({
    where: { id: parsed.data.feedbackId },
    data: { duplicateOfId: null },
  });

  revalidatePath(`/admin/feedback/${parsed.data.feedbackId}`);
  revalidatePath("/admin/feedback");
  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  redirect(`/admin/feedback/${parsed.data.feedbackId}`);
}

