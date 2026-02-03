"use server";

import { z } from "zod";

import { createServerAction } from "@/lib/actions/create-server-action";
import { prisma } from "@/lib/db";
import { POINTS } from "@/lib/gamification/rules";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";

const releaseReadSchema = z.object({
  releaseId: z.string().min(1),
  repo: z.string().min(1),
  platformSlug: z.string().min(1),
});

export const markReleaseRead = createServerAction({
  auth: "session",
  schema: releaseReadSchema,
  parse: (input: z.infer<typeof releaseReadSchema>) => input,
  handler: async ({ session, input }) => {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.releaseRead.findUnique({
        where: {
          userId_releaseId: {
            userId: session.user.id,
            releaseId: input.releaseId,
          },
        },
        select: { id: true },
      });

      if (existing) return;

      await tx.releaseRead.create({
        data: {
          userId: session.user.id,
          releaseId: input.releaseId,
          repo: input.repo,
        },
      });

      await applyGamificationEvent(tx, {
        userId: session.user.id,
        pointsDelta: POINTS.releaseRead,
        releaseReadDelta: 1,
      });
    });

    return {
      revalidatePaths: [`/platforms/${input.platformSlug}`, "/leaderboard"],
    };
  },
});
