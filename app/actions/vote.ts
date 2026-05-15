"use server";

import { revalidatePath } from "next/cache";

import { requireSession } from "@/lib/authz";
import { voteOnFeedbackCore } from "@/lib/feedback/vote-core";

export async function voteOnFeedback(input: {
  feedbackId: string;
  /**
   * Kept for backward compatibility with existing callers/data structures.
   * Only `1` (like) is supported now.
   */
  value?: 1;
}) {
  const session = await requireSession();
  const result = await voteOnFeedbackCore({
    userId: session.user.id,
    feedbackId: input.feedbackId,
  });
  if (result.didUpdateStats) {
    revalidatePath("/leaderboard");
  }
  return { voteScore: result.voteScore, userVote: result.userVote };
}
