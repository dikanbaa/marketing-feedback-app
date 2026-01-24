"use server";

import { z } from "zod";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";
import { setWatchState } from "@/lib/feedback/watchers";
import { feedbackIdSchema } from "@/lib/validations/schemas";

const watchSchema = z.object({
  feedbackId: feedbackIdSchema,
  watching: z.boolean(),
});

export const setFeedbackWatchState = createServerAction({
  auth: "session",
  schema: watchSchema,
  onInvalidRedirect: (input: z.infer<typeof watchSchema>) =>
    `/feedback/${input.feedbackId}?error=watch_invalid`,
  handler: async ({ session, input }) => {
    await setWatchState(prisma, {
      feedbackId: input.feedbackId,
      userId: session.user.id,
      watching: input.watching,
    });

    return {
      revalidatePaths: [`/feedback/${input.feedbackId}`, "/notifications"],
      redirectTo: `/feedback/${input.feedbackId}`,
    };
  },
});
