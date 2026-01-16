"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";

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

