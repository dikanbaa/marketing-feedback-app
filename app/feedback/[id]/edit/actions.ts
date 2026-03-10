"use server";

import { z } from "zod";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";
import { SUCCESS_SUBTYPES } from "@/lib/feedback/success-subtype";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";

const successSubtypeSchema = z.enum(SUCCESS_SUBTYPES);

const updateFeedbackSchema = z
  .object({
    feedbackId: z.string().min(1),
    title: z.string().min(1, "Title is required.").max(120, "Title must be 120 characters or fewer."),
    description: z.string().min(1, "Description is required.").max(6000, "Description must be 6,000 characters or fewer."),
    type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"]),
    successSubtype: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      successSubtypeSchema.optional(),
    ),
  })
  .superRefine((data, ctx) => {
    if (data.type === "SUCCESS" && !data.successSubtype) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["successSubtype"],
        message: "Please select a success type.",
      });
    }
  });

export type UpdateFeedbackResult = {
  fieldErrors: Record<string, string[]>;
};

export async function updateFeedback(formData: FormData): Promise<UpdateFeedbackResult | void> {
  const raw = {
    feedbackId: formData.get("feedbackId"),
    title: formData.get("title"),
    description: formData.get("description"),
    type: formData.get("type"),
    successSubtype: formData.get("successSubtype"),
  };

  const parsed = updateFeedbackSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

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
    successSubtype: formData.get("successSubtype"),
  }),
  onInvalidRedirect: (formData: FormData) =>
    `/feedback/${String(formData.get("feedbackId") ?? "")}/edit?error=invalid`,
  handler: async ({ session, input }) => {
    const feedback = await prisma.feedback.findUnique({
      where: { id: input.feedbackId },
      select: {
        authorId: true,
        type: true,
        platform: { select: { slug: true } },
      },
    });

    if (!feedback) {
      return { redirectTo: "/platforms" };
    }

    if (feedback.authorId !== session.user.id) {
      return { redirectTo: `/feedback/${input.feedbackId}` };
    }

    const wasSuccess = feedback.type === "SUCCESS";
    const isSuccess = input.type === "SUCCESS";
    const shouldUpdateStats = wasSuccess !== isSuccess;
    const pointsDelta = shouldUpdateStats
      ? isSuccess
        ? POINTS.success - POINTS.idea
        : POINTS.idea - POINTS.success
      : 0;
    const ideaDelta = shouldUpdateStats ? (isSuccess ? -1 : 1) : 0;
    const successDelta = shouldUpdateStats ? (isSuccess ? 1 : -1) : 0;

    await prisma.$transaction(async (tx) => {
      await tx.feedback.update({
        where: { id: input.feedbackId },
        data: {
          title: input.title,
          description: input.description,
          type: input.type,
          successSubtype:
            input.type === "SUCCESS" ? (input.successSubtype ?? "SUCCESS_STORY") : null,
        },
      });

      if (shouldUpdateStats) {
        await applyGamificationEvent(tx, {
          userId: feedback.authorId,
          pointsDelta,
          ideaDelta,
          successDelta,
        });
      }
    });

    return {
      revalidatePaths: [
        `/feedback/${input.feedbackId}`,
        `/platforms/${feedback.platform.slug}`,
        "/leaderboard",
      ],
      redirectTo: `/feedback/${input.feedbackId}`,
    };
  },
});
