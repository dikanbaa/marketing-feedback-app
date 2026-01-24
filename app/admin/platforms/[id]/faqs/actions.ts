"use server"

import { z } from "zod"

import { prisma } from "@/lib/db"
import { createServerAction } from "@/lib/actions/create-server-action"

const faqSchema = z.object({
  question: z.string().trim().min(2).max(200),
  answer: z.string().trim().min(2).max(2000),
})

export async function createPlatformFaq(platformId: string, formData: FormData) {
  return createPlatformFaqAction(platformId, formData)
}

export async function updatePlatformFaq(
  platformId: string,
  faqId: string,
  formData: FormData
) {
  return updatePlatformFaqAction(platformId, faqId, formData)
}

export async function deletePlatformFaq(platformId: string, faqId: string) {
  return deletePlatformFaqAction(platformId, faqId)
}

const createPlatformFaqAction = createServerAction({
  auth: "admin",
  schema: faqSchema,
  parse: (_platformId: string, formData: FormData) => ({
    question: formData.get("question"),
    answer: formData.get("answer"),
  }),
  onInvalidRedirect: (platformId: string) =>
    `/admin/platforms/${platformId}/faqs?error=invalid`,
  handler: async ({ input }, platformId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    const lastFaq = await prisma.platformFaq.findFirst({
      where: { platformId },
      orderBy: { position: "desc" },
      select: { position: true },
    })

    await prisma.platformFaq.create({
      data: {
        platformId,
        question: input.question,
        answer: input.answer,
        position: (lastFaq?.position ?? -1) + 1,
      },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/faqs`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/faqs`,
    }
  },
})

const updatePlatformFaqAction = createServerAction({
  auth: "admin",
  schema: faqSchema,
  parse: (_platformId: string, _faqId: string, formData: FormData) => ({
    question: formData.get("question"),
    answer: formData.get("answer"),
  }),
  onInvalidRedirect: (platformId: string, faqId: string) =>
    `/admin/platforms/${platformId}/faqs/${faqId}/edit?error=invalid`,
  handler: async ({ input }, platformId: string, faqId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    await prisma.platformFaq.updateMany({
      where: { id: faqId, platformId },
      data: { question: input.question, answer: input.answer },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/faqs`,
        `/admin/platforms/${platformId}/faqs/${faqId}/edit`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/faqs`,
    }
  },
})

const deletePlatformFaqAction = createServerAction({
  auth: "admin",
  handler: async (_ctx, platformId: string, faqId: string) => {
    const platform = await prisma.platform.findUnique({
      where: { id: platformId },
      select: { slug: true },
    })
    if (!platform) {
      return { redirectTo: "/admin/platforms" }
    }

    await prisma.platformFaq.deleteMany({
      where: { id: faqId, platformId },
    })

    return {
      revalidatePaths: [
        `/admin/platforms/${platformId}/faqs`,
        `/platforms/${platform.slug}`,
      ],
      redirectTo: `/admin/platforms/${platformId}/faqs`,
    }
  },
})
