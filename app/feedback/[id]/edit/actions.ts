"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

const updateFeedbackSchema = z.object({
  feedbackId: z.string().min(1),
  title: z.string().min(4).max(120),
  description: z.string().min(10).max(6000),
  type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "OTHER"]),
});

export async function updateFeedback(formData: FormData) {
  const session = await requireSession();

  const parsed = updateFeedbackSchema.safeParse({
    feedbackId: formData.get("feedbackId"),
    title: formData.get("title"),
    description: formData.get("description"),
    type: formData.get("type"),
  });

  if (!parsed.success) {
    redirect(`/feedback/${String(formData.get("feedbackId") ?? "")}/edit?error=invalid`);
  }

  const feedback = await prisma.feedback.findUnique({
    where: { id: parsed.data.feedbackId },
    select: { authorId: true, platform: { select: { slug: true } } },
  });

  if (!feedback) redirect("/platforms");

  if (feedback.authorId !== session.user.id) {
    redirect(`/feedback/${parsed.data.feedbackId}`);
  }

  await prisma.feedback.update({
    where: { id: parsed.data.feedbackId },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      type: parsed.data.type,
    },
  });

  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  revalidatePath(`/platforms/${feedback.platform.slug}`);
  redirect(`/feedback/${parsed.data.feedbackId}`);
}
