"use server"

import { z } from "zod"

import { prisma } from "@/lib/db"
import { createServerAction } from "@/lib/actions/create-server-action"

const labelSchema = z.object({
  name: z.string().trim().min(2).max(50),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Enter a valid hex color").default("#6b7280"),
  description: z.string().trim().max(200).optional().or(z.literal("")),
})

export async function createLabel(platformId: string, formData: FormData) {
  return createLabelAction(platformId, formData)
}

export async function updateLabel(
  platformId: string,
  labelId: string,
  formData: FormData
) {
  return updateLabelAction(platformId, labelId, formData)
}

export async function deleteLabel(platformId: string, labelId: string) {
  return deleteLabelAction(platformId, labelId)
}

const createLabelAction = createServerAction({
  auth: "admin",
  schema: labelSchema,
  parse: (_platformId: string, formData: FormData) => ({
    name: formData.get("name"),
    color: formData.get("color") || "#6b7280",
    description: formData.get("description"),
  }),
  onInvalidRedirect: (platformId: string) =>
    `/admin/platforms/${platformId}/labels?error=invalid`,
  handler: async ({ input }, platformId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    await prisma.label.create({
      data: {
        platformId,
        name: input.name,
        color: input.color,
        description: input.description || null,
      },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/labels`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/labels`,
    }
  },
})

const updateLabelAction = createServerAction({
  auth: "admin",
  schema: labelSchema,
  parse: (_platformId: string, _labelId: string, formData: FormData) => ({
    name: formData.get("name"),
    color: formData.get("color") || "#6b7280",
    description: formData.get("description"),
  }),
  onInvalidRedirect: (platformId: string, labelId: string) =>
    `/admin/platforms/${platformId}/labels/${labelId}/edit?error=invalid`,
  handler: async ({ input }, platformId: string, labelId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    await prisma.label.updateMany({
      where: { id: labelId, platformId },
      data: {
        name: input.name,
        color: input.color,
        description: input.description || null,
      },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/labels`,
        `/admin/platforms/${platformId}/labels/${labelId}/edit`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/labels`,
    }
  },
})

const deleteLabelAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, platformId: string, labelId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    await prisma.label.deleteMany({
      where: { id: labelId, platformId },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/labels`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/labels`,
    }
  },
})
