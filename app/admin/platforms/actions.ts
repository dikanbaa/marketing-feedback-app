"use server";

import { PlatformServiceStatus } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";
import { buildGithubIssueBody, createGithubIssue, isGithubConfigured } from "@/lib/github";

const platformSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use kebab-case (a-z, 0-9, -)"),
  description: z.string().max(2000).optional().or(z.literal("")),
  userGuideUrl: z
    .string()
    .trim()
    .url("Enter a valid URL (include https://)")
    .max(1000)
    .optional()
    .or(z.literal("")),
  color: z.string().max(32).optional().or(z.literal("")),
  serviceStatus: z.nativeEnum(PlatformServiceStatus),
  serviceStatusTitle: z.string().trim().max(120).optional().or(z.literal("")),
  serviceStatusMessage: z.string().trim().max(500).optional().or(z.literal("")),
});

const repoSchema = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);

export async function createPlatform(formData: FormData) {
  return createPlatformAction(formData);
}

export async function updatePlatform(platformId: string, formData: FormData) {
  return updatePlatformAction(platformId, formData);
}

export async function deletePlatform(platformId: string) {
  return deletePlatformAction(platformId);
}

export async function addPlatformGithubRepo(platformId: string, formData: FormData) {
  return addPlatformGithubRepoAction(platformId, formData);
}

export async function removePlatformGithubRepo(platformId: string, repoId: string) {
  return removePlatformGithubRepoAction(platformId, repoId);
}

const createPlatformAction = createServerAction({
  auth: "admin",
  schema: platformSchema,
  parse: (formData: FormData) => ({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    userGuideUrl: formData.get("userGuideUrl"),
    color: formData.get("color"),
    serviceStatus: formData.get("serviceStatus"),
    serviceStatusTitle: formData.get("serviceStatusTitle"),
    serviceStatusMessage: formData.get("serviceStatusMessage"),
  }),
  onInvalidRedirect: "/admin/platforms/new?error=invalid",
  handler: async ({ input }) => {
    const {
      name,
      slug,
      description,
      userGuideUrl,
      color,
      serviceStatus,
      serviceStatusTitle,
      serviceStatusMessage,
    } = input;
    const cleanedUserGuideUrl = userGuideUrl?.trim();
    const cleanedServiceStatusTitle = serviceStatusTitle?.trim();
    const cleanedServiceStatusMessage = serviceStatusMessage?.trim();
    const normalizedServiceStatusTitle =
      serviceStatus === "OPERATIONAL"
        ? null
        : cleanedServiceStatusTitle
          ? cleanedServiceStatusTitle
          : null;
    const normalizedServiceStatusMessage =
      serviceStatus === "OPERATIONAL"
        ? null
        : cleanedServiceStatusMessage
          ? cleanedServiceStatusMessage
          : null;
    try {
      await prisma.platform.create({
        data: {
          name,
          slug,
          description: description || null,
          userGuideUrl: cleanedUserGuideUrl ? cleanedUserGuideUrl : null,
          color: color || null,
          serviceStatus,
          serviceStatusTitle: normalizedServiceStatusTitle,
          serviceStatusMessage: normalizedServiceStatusMessage,
        },
      });
    } catch {
      return { redirectTo: "/admin/platforms/new?error=conflict" };
    }

    return {
      revalidatePaths: ["/platforms", "/admin/platforms", `/${slug}/user-guide`],
      redirectTo: "/admin/platforms",
    };
  },
});

const updatePlatformAction = createServerAction({
  auth: "admin",
  schema: platformSchema,
  parse: (_platformId: string, formData: FormData) => ({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    userGuideUrl: formData.get("userGuideUrl"),
    color: formData.get("color"),
    serviceStatus: formData.get("serviceStatus"),
    serviceStatusTitle: formData.get("serviceStatusTitle"),
    serviceStatusMessage: formData.get("serviceStatusMessage"),
  }),
  onInvalidRedirect: (platformId: string) =>
    `/admin/platforms/${platformId}/edit?error=invalid`,
  handler: async ({ input }, platformId: string) => {
    const {
      name,
      slug,
      description,
      userGuideUrl,
      color,
      serviceStatus,
      serviceStatusTitle,
      serviceStatusMessage,
    } = input;
    const cleanedUserGuideUrl = userGuideUrl?.trim();
    const cleanedServiceStatusTitle = serviceStatusTitle?.trim();
    const cleanedServiceStatusMessage = serviceStatusMessage?.trim();
    const normalizedServiceStatusTitle =
      serviceStatus === "OPERATIONAL"
        ? null
        : cleanedServiceStatusTitle
          ? cleanedServiceStatusTitle
          : null;
    const normalizedServiceStatusMessage =
      serviceStatus === "OPERATIONAL"
        ? null
        : cleanedServiceStatusMessage
          ? cleanedServiceStatusMessage
          : null;
    try {
      await prisma.platform.update({
        where: { id: platformId },
        data: {
          name,
          slug,
          description: description || null,
          userGuideUrl: cleanedUserGuideUrl ? cleanedUserGuideUrl : null,
          color: color || null,
          serviceStatus,
          serviceStatusTitle: normalizedServiceStatusTitle,
          serviceStatusMessage: normalizedServiceStatusMessage,
        },
      });
    } catch {
      return { redirectTo: `/admin/platforms/${platformId}/edit?error=conflict` };
    }

    return {
      revalidatePaths: [
        "/platforms",
        "/admin/platforms",
        `/admin/platforms/${platformId}/edit`,
        `/platforms/${slug}`,
        `/${slug}/user-guide`,
      ],
      redirectTo: "/admin/platforms",
    };
  },
});

const deletePlatformAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, platformId: string) => {
    await prisma.platform.delete({ where: { id: platformId } });
    return {
      revalidatePaths: ["/platforms", "/admin/platforms"],
      redirectTo: "/admin/platforms",
    };
  },
});

const addPlatformGithubRepoAction = createServerAction({
  auth: "admin",
  schema: z.object({ repo: repoSchema }),
  parse: (_platformId: string, formData: FormData) => ({
    repo: formData.get("repo"),
  }),
  onInvalidRedirect: (platformId: string) =>
    `/admin/platforms/${platformId}/edit?error=repo_invalid`,
  handler: async ({ input }, platformId: string) => {
    if (!isGithubConfigured()) {
      return { redirectTo: `/admin/platforms/${platformId}/edit?error=github_unconfigured` };
    }

    const [owner, repo] = input.repo.split("/");

    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { name: true },
    });
    if (!platform) {
      return { redirectTo: `/admin/platforms/${platformId}/edit?error=repo_invalid` };
    }

    let platformRepo:
      | { id: string; platformId: string; owner: string; repo: string }
      | null = null;
    try {
      platformRepo = await prisma.platformGithubRepo.create({
        data: { platformId, owner, repo },
      });
    } catch {
      return { redirectTo: `/admin/platforms/${platformId}/edit?error=repo_conflict` };
    }

    const plannedFeedback = await prisma.feedback.findMany({
      where: { platformId, status: "PLANNED" },
      select: { id: true, title: true, description: true },
    });

    for (const feedback of plannedFeedback) {
      const result = await createGithubIssue({
        owner,
        repo,
        title: feedback.title,
        body: buildGithubIssueBody({
          platformName: platform.name,
          feedbackId: feedback.id,
          description: feedback.description,
        }),
      });

      if (!result) continue;

      await prisma.feedbackGithubIssue.create({
        data: {
          feedbackId: feedback.id,
          platformGithubRepoId: platformRepo.id,
          githubIssueNumber: result.number,
          githubIssueUrl: result.url,
        },
      });
    }

    return {
      revalidatePaths: [`/admin/platforms/${platformId}/edit`, "/admin/platforms"],
      redirectTo: `/admin/platforms/${platformId}/edit`,
    };
  },
});

const removePlatformGithubRepoAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, platformId: string, repoId: string) => {
    await prisma.platformGithubRepo.deleteMany({
      where: { id: repoId, platformId },
    });
    return {
      revalidatePaths: [`/admin/platforms/${platformId}/edit`, "/admin/platforms"],
      redirectTo: `/admin/platforms/${platformId}/edit`,
    };
  },
});

