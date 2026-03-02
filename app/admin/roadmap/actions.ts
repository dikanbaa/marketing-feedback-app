"use server";

import { NotificationType } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { z } from "zod";

import { createServerAction } from "@/lib/actions/create-server-action";
import { prisma } from "@/lib/db";
import { buildGithubIssueBody, createGithubIssue, searchGithubIssues } from "@/lib/github";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";
import { requireAdmin } from "@/lib/authz";
import { getFeedbackAvailableForRoadmap } from "@/lib/roadmap/queries";
import {
  addCustomItemSchema,
  addFeedbackItemSchema,
  addGithubIssueItemSchema,
  createReleaseSchema,
  reorderItemsSchema,
  reorderReleasesSchema,
  toggleItemVisibilitySchema,
  updateReleaseSchema,
} from "@/lib/validations/schemas";

export async function createRelease(formData: FormData) {
  return createReleaseAction(formData);
}

export async function updateRelease(releaseId: string, formData: FormData) {
  return updateReleaseAction(releaseId, formData);
}

export async function deleteRelease(releaseId: string) {
  return deleteReleaseAction(releaseId);
}

export async function publishRelease(releaseId: string) {
  return publishReleaseAction(releaseId);
}

export async function unpublishRelease(releaseId: string) {
  return unpublishReleaseAction(releaseId);
}

export async function reorderReleases(formData: FormData) {
  return reorderReleasesAction(formData);
}

const createReleaseAction = createServerAction({
  auth: "admin",
  schema: createReleaseSchema,
  parse: (formData: FormData) => ({
    name: formData.get("name"),
    description: formData.get("description"),
    targetDate: formData.get("targetDate"),
    platformId: formData.get("platformId"),
  }),
  onInvalidRedirect: "/admin/roadmap?error=invalid",
  handler: async ({ input }) => {
    const { name, description, targetDate, platformId } = input;

    // Get max position for this platform
    const lastRelease = await prisma.roadmapRelease.findFirst({
      where: { platformId },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.roadmapRelease.create({
      data: {
        name,
        description: description || null,
        targetDate: targetDate ? new Date(targetDate) : null,
        platformId,
        position: (lastRelease?.position ?? -1) + 1,
        status: "DRAFT",
      },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const updateReleaseAction = createServerAction({
  auth: "admin",
  schema: updateReleaseSchema,
  parse: (_releaseId: string, formData: FormData) => ({
    releaseId: formData.get("releaseId"),
    name: formData.get("name"),
    description: formData.get("description"),
    targetDate: formData.get("targetDate"),
    status: formData.get("status"),
  }),
  onInvalidRedirect: (releaseId: string) =>
    `/admin/roadmap?releaseId=${releaseId}&error=invalid`,
  handler: async ({ input }, _releaseId: string) => {
    const { releaseId, name, description, targetDate, status } = input;

    const updateData: {
      name?: string;
      description?: string | null;
      targetDate?: Date | null;
      status?: "DRAFT" | "PUBLISHED" | "ARCHIVED";
    } = {};

    if (name !== undefined) updateData.name = name;
    if (description !== undefined) updateData.description = description;
    if (targetDate !== undefined) {
      updateData.targetDate = targetDate ? new Date(targetDate) : null;
    }
    if (status !== undefined) updateData.status = status;

    await prisma.roadmapRelease.update({
      where: { id: releaseId },
      data: updateData,
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const deleteReleaseAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, releaseId: string) => {
    await prisma.roadmapRelease.delete({
      where: { id: releaseId },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const publishReleaseAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, releaseId: string) => {
    await prisma.roadmapRelease.update({
      where: { id: releaseId },
      data: { status: "PUBLISHED" },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const unpublishReleaseAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, releaseId: string) => {
    await prisma.roadmapRelease.update({
      where: { id: releaseId },
      data: { status: "DRAFT" },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const reorderReleasesAction = createServerAction({
  auth: "admin",
  schema: reorderReleasesSchema,
  parse: (formData: FormData) => {
    const platformId = formData.get("platformId");
    const releaseIds = formData.get("releaseIds");

    return {
      platformId,
      releaseIds: releaseIds ? JSON.parse(releaseIds as string) : [],
    };
  },
  onInvalidRedirect: "/admin/roadmap?error=invalid",
  handler: async ({ input }) => {
    const { platformId, releaseIds } = input;

    await prisma.$transaction(
      releaseIds.map((releaseId: string, index: number) =>
        prisma.roadmapRelease.updateMany({
          where: { id: releaseId, platformId },
          data: { position: index },
        })
      )
    );

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

// ---------------------------------------------------------------------------
// Item management actions
// ---------------------------------------------------------------------------

const PLANNABLE_STATUSES = ["NEW", "UNDER_REVIEW"] as const;

export const addFeedbackToRelease: (input: z.infer<typeof addFeedbackItemSchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: addFeedbackItemSchema,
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
        platform: { select: { name: true } },
        githubIssues: { select: { platformGithubRepoId: true } },
      },
    });

    if (!feedback) {
      return { redirectTo: "/admin/roadmap?error=feedback_not_found" };
    }

    // Get next position in release
    const lastItem = await prisma.roadmapItem.findFirst({
      where: { roadmapReleaseId: input.roadmapReleaseId },
      orderBy: { position: "desc" },
      select: { position: true },
    });
    const nextPosition = (lastItem?.position ?? -1) + 1;

    const shouldTransition = (PLANNABLE_STATUSES as readonly string[]).includes(
      feedback.status
    );

    try {
      if (shouldTransition) {
        // Atomic: create item + update status + notify
        await prisma.$transaction(async (tx) => {
          await tx.roadmapItem.create({
            data: {
              type: "FEEDBACK",
              roadmapReleaseId: input.roadmapReleaseId,
              feedbackId: input.feedbackId,
              position: nextPosition,
            },
          });

          await tx.feedback.update({
            where: { id: input.feedbackId },
            data: { status: "PLANNED" },
          });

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
                statusTo: "PLANNED",
              })),
            });
          }
        });

        // Create GitHub issues outside transaction (external API calls)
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
      } else {
        // Status is already past NEW/UNDER_REVIEW — just create the item
        await prisma.roadmapItem.create({
          data: {
            type: "FEEDBACK",
            roadmapReleaseId: input.roadmapReleaseId,
            feedbackId: input.feedbackId,
            position: nextPosition,
          },
        });
      }
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return {
          redirectTo: "/admin/roadmap?error=feedback_already_in_release",
        };
      }
      throw error;
    }

    return {
      revalidatePaths: [
        "/admin/roadmap",
        `/feedback/${input.feedbackId}`,
        `/admin/feedback/${input.feedbackId}`,
      ],
    };
  },
});

export const addCustomItem: (input: z.infer<typeof addCustomItemSchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: addCustomItemSchema,
  handler: async ({ input }) => {
    const lastItem = await prisma.roadmapItem.findFirst({
      where: { roadmapReleaseId: input.roadmapReleaseId },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.roadmapItem.create({
      data: {
        type: "CUSTOM",
        roadmapReleaseId: input.roadmapReleaseId,
        title: input.title,
        description: input.description ?? null,
        position: (lastItem?.position ?? -1) + 1,
      },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

export const addGithubIssueItem: (input: z.infer<typeof addGithubIssueItemSchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: addGithubIssueItemSchema,
  handler: async ({ input }) => {
    const lastItem = await prisma.roadmapItem.findFirst({
      where: { roadmapReleaseId: input.roadmapReleaseId },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.roadmapItem.create({
      data: {
        type: "GITHUB_ISSUE",
        roadmapReleaseId: input.roadmapReleaseId,
        title: input.title,
        githubIssueUrl: input.githubIssueUrl,
        githubIssueNumber: input.githubIssueNumber,
        position: (lastItem?.position ?? -1) + 1,
      },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const removeItemSchema = z.object({
  itemId: z.string(),
});

export const removeItemFromRelease: (input: z.infer<typeof removeItemSchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: removeItemSchema,
  parse: (data: { itemId: string }) => data,
  handler: async ({ input }) => {
    await prisma.roadmapItem.delete({
      where: { id: input.itemId },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

export const reorderItems: (input: z.infer<typeof reorderItemsSchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: reorderItemsSchema,
  handler: async ({ input }) => {
    const { roadmapReleaseId, itemIds } = input;

    await prisma.$transaction(
      itemIds.map((itemId: string, index: number) =>
        prisma.roadmapItem.updateMany({
          where: { id: itemId, roadmapReleaseId },
          data: { position: index },
        })
      )
    );

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

const moveItemSchema = z.object({
  itemId: z.string(),
  targetReleaseId: z.string(),
});

export const moveItemToRelease = createServerAction({
  auth: "admin",
  schema: moveItemSchema,
  handler: async ({ input }) => {
    const lastItem = await prisma.roadmapItem.findFirst({
      where: { roadmapReleaseId: input.targetReleaseId },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    await prisma.roadmapItem.update({
      where: { id: input.itemId },
      data: {
        roadmapReleaseId: input.targetReleaseId,
        position: (lastItem?.position ?? -1) + 1,
      },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

export const toggleItemVisibility: (input: z.infer<typeof toggleItemVisibilitySchema>) => Promise<void | { revalidatePaths?: string[]; redirectTo?: string }> = createServerAction({
  auth: "admin",
  schema: toggleItemVisibilitySchema,
  parse: (data: { itemId: string }) => data,
  handler: async ({ input }) => {
    const item = await prisma.roadmapItem.findUnique({
      where: { id: input.itemId },
      select: { isVisible: true },
    });

    if (!item) {
      return { redirectTo: "/admin/roadmap?error=item_not_found" };
    }

    await prisma.roadmapItem.update({
      where: { id: input.itemId },
      data: { isVisible: !item.isVisible },
    });

    return {
      revalidatePaths: ["/admin/roadmap"],
    };
  },
});

// ---------------------------------------------------------------------------
// Search helpers for add-item popover (client-callable server actions)
// ---------------------------------------------------------------------------

export async function getAvailableFeedback(platformId: string) {
  await requireAdmin();
  return getFeedbackAvailableForRoadmap(platformId);
}

export async function searchGithubIssuesForPlatform(
  platformId: string,
  query: string
) {
  await requireAdmin();

  const repos = await prisma.platformGithubRepo.findMany({
    where: { platformId },
    select: { id: true, owner: true, repo: true },
  });

  if (repos.length === 0) {
    return {
      hasRepos: false as const,
      issues: [] as Array<{
        number: number;
        title: string;
        state: string;
        html_url: string;
        labels: string[];
        repoOwner: string;
        repoName: string;
      }>,
    };
  }

  const allIssues: Array<{
    number: number;
    title: string;
    state: string;
    html_url: string;
    labels: string[];
    repoOwner: string;
    repoName: string;
  }> = [];

  for (const repo of repos) {
    const issues = await searchGithubIssues(repo.owner, repo.repo, query);
    allIssues.push(
      ...issues.map((issue) => ({
        ...issue,
        repoOwner: repo.owner,
        repoName: repo.repo,
      }))
    );
  }

  return { hasRepos: true as const, issues: allIssues };
}
