"use server";

import { z } from "zod";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";

const updateFeedbackSchema = z.object({
  feedbackId: z.string().min(1),
  title: z.string().min(1).max(120),
  description: z.string().min(1).max(6000),
  type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "OTHER"]),
});

export async function updateFeedback(formData: FormData) {
  return updateFeedbackAction(formData);
}

const updateFeedbackAction = createServerAction({
  auth: "session",
  schema: updateFeedbackSchema,
  parse: (formData: FormData) => ({
    feedbackId: formData.get("feedbackId"),
    title: formData.get("title"),
    description: formData.get("description"),
    type: formData.get("type"),
  }),
  onInvalidRedirect: (formData: FormData) =>
    `/feedback/${String(formData.get("feedbackId") ?? "")}/edit?error=invalid`,
  handler: async ({ session, input }) => {
    const feedback = await prisma.feedback.findUnique({
      where: { id: input.feedbackId },
      select: { authorId: true, platform: { select: { slug: true } } },
    });

    if (!feedback) {
      return { redirectTo: "/platforms" };
    }

    if (feedback.authorId !== session.user.id) {
      return { redirectTo: `/feedback/${input.feedbackId}` };
    }

    await prisma.feedback.update({
      where: { id: input.feedbackId },
      data: {
        title: input.title,
        description: input.description,
        type: input.type,
      },
    });

    return {
      revalidatePaths: [`/feedback/${input.feedbackId}`, `/platforms/${feedback.platform.slug}`],
      redirectTo: `/feedback/${input.feedbackId}`,
    };
  },
});
