"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { NotificationType } from "@prisma/client";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

const commentSchema = z.object({
  feedbackId: z.string().min(1),
  content: z.string().min(1).max(4000),
  isOfficial: z.boolean().optional(),
});

export async function addComment(input: {
  feedbackId: string;
  content: string;
  isOfficial?: boolean;
}) {
  const session = await requireSession();
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) redirect(`/feedback/${input.feedbackId}?error=comment_invalid`);

  const isOfficial =
    parsed.data.isOfficial === true && session.user.role === "ADMIN";

  const feedback = await prisma.feedback.findUnique({
    where: { id: parsed.data.feedbackId },
    select: { authorId: true },
  });
  if (!feedback) redirect(`/feedback/${parsed.data.feedbackId}?error=comment_invalid`);

  await prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: {
        feedbackId: parsed.data.feedbackId,
        content: parsed.data.content,
        isOfficial,
        userId: session.user.id,
      },
      select: { id: true },
    });

    const watchers = await tx.feedbackWatcher.findMany({
      where: { feedbackId: parsed.data.feedbackId },
      select: { userId: true },
    });

    const recipientIds = new Set(
      [feedback.authorId, ...watchers.map((watcher) => watcher.userId)].filter(
        (id) => id !== session.user.id
      )
    );

    if (recipientIds.size > 0) {
      await tx.notification.createMany({
        data: Array.from(recipientIds).map((userId) => ({
          userId,
          feedbackId: parsed.data.feedbackId,
          commentId: comment.id,
          type: NotificationType.NEW_COMMENT,
        })),
      });
    }
  });

  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  redirect(`/feedback/${parsed.data.feedbackId}`);
}

