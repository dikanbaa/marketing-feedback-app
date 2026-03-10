"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";
import { feedbackTypeSchema } from "@/lib/feedback/types";
import { parseMentionIds, processScreenshots, processAttachments } from "@/lib/feedback/uploads";
import { watchFeedback } from "@/lib/feedback/watchers";
import { SUCCESS_SUBTYPES } from "@/lib/feedback/success-subtype";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { getPlatformBySlug } from "@/lib/platforms/queries";

const successSubtypeSchema = z.enum(SUCCESS_SUBTYPES);

const createFeedbackSchema = z
  .object({
    platformSlug: z.string().min(1),
    title: z.string().min(1, "Title is required.").max(120, "Title must be 120 characters or fewer."),
    description: z.string().min(1, "Description is required.").max(6000, "Description must be 6,000 characters or fewer."),
    type: feedbackTypeSchema.default("OTHER"),
    successSubtype: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      successSubtypeSchema.optional(),
    ),
    clarifications: z.string().max(6000, "Combined answers must be 6,000 characters or fewer.").optional().or(z.literal("")),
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

export type CreateFeedbackResult = {
  fieldErrors: Record<string, string[]>;
};

export async function createFeedback(formData: FormData): Promise<CreateFeedbackResult | void> {
  const session = await requireSession();

  const parsed = createFeedbackSchema.safeParse({
    platformSlug: formData.get("platformSlug"),
    title: formData.get("title"),
    description: formData.get("description"),
    type: formData.get("type"),
    successSubtype: formData.get("successSubtype"),
    clarifications: formData.get("clarifications"),
  });

  if (!parsed.success) {
    return {
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const platform = await getPlatformBySlug(parsed.data.platformSlug, {
    id: true,
    slug: true,
  });
  if (!platform) redirect("/platforms");

  const screenshots = await processScreenshots(formData);
  const attachments = await processAttachments(formData);
  const mentionIds = parseMentionIds(formData.get("mentions")).filter(
    (id) => id !== session.user.id
  );

  const description =
    parsed.data.clarifications && parsed.data.clarifications.trim().length > 0
      ? `${parsed.data.description}\n\n---\nClarifications\n${parsed.data.clarifications.trim()}\n`
      : parsed.data.description;

  const feedback = await prisma.$transaction(async (tx) => {
    const created = await tx.feedback.create({
      data: {
        title: parsed.data.title,
        description,
        type: parsed.data.type,
        successSubtype:
          parsed.data.type === "SUCCESS"
            ? (parsed.data.successSubtype ?? "SUCCESS_STORY")
            : null,
        platformId: platform.id,
        authorId: session.user.id,
        screenshots: {
          create: screenshots,
        },
        attachments: {
          create: attachments,
        },
      },
      select: { id: true },
    });

    if (mentionIds.length > 0) {
      await tx.notification.createMany({
        data: mentionIds.map((userId) => ({
          userId,
          feedbackId: created.id,
          type: NotificationType.MENTION,
        })),
      });
    }

    await watchFeedback(tx, { feedbackId: created.id, userId: session.user.id });

    const isSuccess = parsed.data.type === "SUCCESS";
    await applyGamificationEvent(tx, {
      userId: session.user.id,
      pointsDelta: isSuccess ? POINTS.success : POINTS.idea,
      successDelta: isSuccess ? 1 : 0,
      ideaDelta: isSuccess ? 0 : 1,
    });

    return created;
  });

  revalidatePath("/leaderboard");
  const isAdmin = session.user.role === "ADMIN";
  redirect(isAdmin ? `/admin/feedback/${feedback.id}` : `/feedback/${feedback.id}`);
}

