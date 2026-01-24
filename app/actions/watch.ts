"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

const watchSchema = z.object({
  feedbackId: z.string().min(1),
  watching: z.boolean(),
});

export async function setFeedbackWatchState(input: {
  feedbackId: string;
  watching: boolean;
}) {
  const session = await requireSession();
  const parsed = watchSchema.safeParse(input);
  if (!parsed.success) redirect(`/feedback/${input.feedbackId}?error=watch_invalid`);

  if (parsed.data.watching) {
    await prisma.feedbackWatcher.upsert({
      where: {
        userId_feedbackId: {
          userId: session.user.id,
          feedbackId: parsed.data.feedbackId,
        },
      },
      update: {},
      create: {
        userId: session.user.id,
        feedbackId: parsed.data.feedbackId,
      },
    });
  } else {
    await prisma.feedbackWatcher.deleteMany({
      where: {
        userId: session.user.id,
        feedbackId: parsed.data.feedbackId,
      },
    });
  }

  revalidatePath(`/feedback/${parsed.data.feedbackId}`);
  revalidatePath("/notifications");
  redirect(`/feedback/${parsed.data.feedbackId}`);
}
