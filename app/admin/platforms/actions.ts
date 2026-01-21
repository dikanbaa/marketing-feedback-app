"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { buildGithubIssueBody, createGithubIssue, isGithubConfigured } from "@/lib/github";

const platformSchema = z.object({
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use kebab-case (a-z, 0-9, -)"),
  description: z.string().max(400).optional().or(z.literal("")),
  color: z.string().max(32).optional().or(z.literal("")),
});

const repoSchema = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/);

export async function createPlatform(formData: FormData) {
  await requireAdmin();

  const parsed = platformSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    color: formData.get("color"),
  });

  if (!parsed.success) {
    redirect("/admin/platforms/new?error=invalid");
  }

  const { name, slug, description, color } = parsed.data;

  try {
    await prisma.platform.create({
      data: {
        name,
        slug,
        description: description || null,
        color: color || null,
      },
    });
  } catch {
    redirect("/admin/platforms/new?error=conflict");
  }

  revalidatePath("/platforms");
  revalidatePath("/admin/platforms");
  redirect("/admin/platforms");
}

export async function updatePlatform(platformId: string, formData: FormData) {
  await requireAdmin();

  const parsed = platformSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    color: formData.get("color"),
  });

  if (!parsed.success) {
    redirect(`/admin/platforms/${platformId}/edit?error=invalid`);
  }

  const { name, slug, description, color } = parsed.data;

  try {
    await prisma.platform.update({
      where: { id: platformId },
      data: {
        name,
        slug,
        description: description || null,
        color: color || null,
      },
    });
  } catch {
    redirect(`/admin/platforms/${platformId}/edit?error=conflict`);
  }

  revalidatePath("/platforms");
  revalidatePath("/admin/platforms");
  revalidatePath(`/admin/platforms/${platformId}/edit`);
  revalidatePath(`/platforms/${slug}`);
  redirect("/admin/platforms");
}

export async function deletePlatform(platformId: string) {
  await requireAdmin();
  await prisma.platform.delete({ where: { id: platformId } });
  revalidatePath("/platforms");
  revalidatePath("/admin/platforms");
  redirect("/admin/platforms");
}

export async function addPlatformGithubRepo(platformId: string, formData: FormData) {
  await requireAdmin();
  if (!isGithubConfigured()) {
    redirect(`/admin/platforms/${platformId}/edit?error=github_unconfigured`);
  }

  const parsed = z.object({ repo: repoSchema }).safeParse({
    repo: formData.get("repo"),
  });

  if (!parsed.success) {
    redirect(`/admin/platforms/${platformId}/edit?error=repo_invalid`);
  }

  const [owner, repo] = parsed.data.repo.split("/");

  const platform = await prisma.platform.findUnique({
    where: { id: platformId },
    select: { name: true },
  });

  if (!platform) {
    redirect(`/admin/platforms/${platformId}/edit?error=repo_invalid`);
  }

  const platformRepo = await prisma.platformGithubRepo
    .create({
      data: { platformId, owner, repo },
    })
    .catch(() => {
      redirect(`/admin/platforms/${platformId}/edit?error=repo_conflict`);
    });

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

  revalidatePath(`/admin/platforms/${platformId}/edit`);
  revalidatePath("/admin/platforms");
  redirect(`/admin/platforms/${platformId}/edit`);
}

export async function removePlatformGithubRepo(platformId: string, repoId: string) {
  await requireAdmin();
  await prisma.platformGithubRepo.deleteMany({
    where: { id: repoId, platformId },
  });
  revalidatePath(`/admin/platforms/${platformId}/edit`);
  revalidatePath("/admin/platforms");
  redirect(`/admin/platforms/${platformId}/edit`);
}

