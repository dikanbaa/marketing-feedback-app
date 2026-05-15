"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireSession } from "@/lib/authz";
import {
  createFeedbackCore,
  CreateFeedbackCoreError,
} from "@/lib/feedback/create-core";
import { feedbackTypeSchema } from "@/lib/feedback/types";
import {
  parseMentionIds,
  processAttachments,
  processScreenshots,
} from "@/lib/feedback/uploads";
import { SUCCESS_SUBTYPES } from "@/lib/feedback/success-subtype";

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

  const screenshots = await processScreenshots(formData);
  const attachments = await processAttachments(formData);
  const mentionIds = parseMentionIds(formData.get("mentions")).filter(
    (id) => id !== session.user.id,
  );

  const description =
    parsed.data.clarifications && parsed.data.clarifications.trim().length > 0
      ? `${parsed.data.description}\n\n---\nClarifications\n${parsed.data.clarifications.trim()}\n`
      : parsed.data.description;

  let result;
  try {
    result = await createFeedbackCore({
      userId: session.user.id,
      platformSlug: parsed.data.platformSlug,
      type: parsed.data.type,
      title: parsed.data.title,
      description,
      successSubtype: parsed.data.successSubtype ?? null,
      screenshots,
      attachments,
      mentionIds,
      forceCreate: true,
      skipAi: true,
    });
  } catch (err) {
    if (err instanceof CreateFeedbackCoreError && err.code === "platform_not_found") {
      redirect("/platforms");
    }
    throw err;
  }

  if (result.kind !== "created") {
    redirect(`/feedback/${result.existing.id}`);
  }

  revalidatePath("/leaderboard");
  const isAdmin = session.user.role === "ADMIN";
  redirect(isAdmin ? `/admin/feedback/${result.feedback.id}` : `/feedback/${result.feedback.id}`);
}
