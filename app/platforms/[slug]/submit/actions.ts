"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

const createFeedbackSchema = z.object({
  platformSlug: z.string().min(1),
  title: z.string().min(4).max(120),
  description: z.string().min(10).max(6000),
  type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "OTHER"]).default("OTHER"),
  clarifications: z.string().max(6000).optional().or(z.literal("")),
});

export async function createFeedback(formData: FormData) {
  const session = await requireSession();

  const parsed = createFeedbackSchema.safeParse({
    platformSlug: formData.get("platformSlug"),
    title: formData.get("title"),
    description: formData.get("description"),
    type: formData.get("type"),
    clarifications: formData.get("clarifications"),
  });

  if (!parsed.success) {
    redirect(`/platforms/${String(formData.get("platformSlug") ?? "")}/submit?error=invalid`);
  }

  const platform = await prisma.platform.findUnique({
    where: { slug: parsed.data.platformSlug },
    select: { id: true, slug: true },
  });
  if (!platform) redirect("/platforms");

  const description =
    parsed.data.clarifications && parsed.data.clarifications.trim().length > 0
      ? `${parsed.data.description}\n\n---\nClarifications\n${parsed.data.clarifications.trim()}\n`
      : parsed.data.description;

  const feedback = await prisma.feedback.create({
    data: {
      title: parsed.data.title,
      description,
      type: parsed.data.type,
      platformId: platform.id,
      authorId: session.user.id,
    },
    select: { id: true },
  });

  redirect(`/feedback/${feedback.id}`);
}

