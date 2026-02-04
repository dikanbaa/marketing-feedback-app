"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NotificationType, type Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";
import { watchFeedback } from "@/lib/feedback/watchers";
import { SUCCESS_SUBTYPES } from "@/lib/feedback/success-subtype";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";

const MAX_SCREENSHOTS = 5;
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

const successSubtypeSchema = z.enum(SUCCESS_SUBTYPES);

const createFeedbackSchema = z
  .object({
    platformSlug: z.string().min(1),
    title: z.string().min(1).max(120),
    description: z.string().min(1).max(6000),
    type: z.enum(["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"]).default("OTHER"),
    successSubtype: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      successSubtypeSchema.optional(),
    ),
    clarifications: z.string().max(6000).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.type === "SUCCESS" && !data.successSubtype) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["successSubtype"],
        message: "Success type is required.",
      });
    }
  });

type ScreenshotCreateInput = Prisma.ScreenshotCreateWithoutFeedbackInput;

async function processScreenshots(formData: FormData) {
  const files = formData.getAll("screenshots");
  const screenshots: ScreenshotCreateInput[] = [];

  for (const file of files.slice(0, MAX_SCREENSHOTS)) {
    if (!(file instanceof File) || file.size === 0) continue;
    if (!ALLOWED_TYPES.includes(file.type)) continue;
    if (file.size > MAX_SIZE) continue;

    const buffer = Buffer.from(await file.arrayBuffer()) as Buffer<ArrayBuffer>;
    screenshots.push({
      filename: file.name,
      mimeType: file.type,
      data: buffer,
      size: file.size,
    });
  }

  return screenshots;
}

function parseMentionIds(rawValue: FormDataEntryValue | null) {
  if (typeof rawValue !== "string" || rawValue.trim().length === 0) return [];
  try {
    const parsed = JSON.parse(rawValue);
    if (!Array.isArray(parsed)) return [];
    return Array.from(new Set(parsed.map((id) => String(id)).filter(Boolean)));
  } catch {
    return [];
  }
}

export async function createFeedback(formData: FormData) {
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
    redirect(`/platforms/${String(formData.get("platformSlug") ?? "")}/submit?error=invalid`);
  }

  const platform = await prisma.platform.findUnique({
    where: { slug: parsed.data.platformSlug },
    select: { id: true, slug: true },
  });
  if (!platform) redirect("/platforms");

  const screenshots = await processScreenshots(formData);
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
  redirect(`/feedback/${feedback.id}`);
}

