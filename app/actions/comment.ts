"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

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

  await prisma.comment.create({
    data: {
      feedbackId: parsed.data.feedbackId,
      content: parsed.data.content,
      isOfficial,
      userId: session.user.id,
    },
  });

  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  redirect(`/feedback/${parsed.data.feedbackId}`);
}

