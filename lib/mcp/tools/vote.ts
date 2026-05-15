import { z } from "zod";

import { prisma } from "@/lib/db";
import { voteOnFeedbackCore } from "@/lib/feedback/vote-core";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { feedbackIdSchema } from "@/lib/validations/schemas";

export const inputSchema = z.object({ feedbackId: feedbackIdSchema }).strict();

export type VoteInput = z.infer<typeof inputSchema>;

export type VoteToolContext = {
  userId: string;
};

export type VoteAction = "voted" | "unvoted" | "no_op";

export type VoteToolResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: {
    voteScore: number;
    userVote: 1 | null;
    action: VoteAction;
  };
};

async function loadFeedbackTitle(feedbackId: string): Promise<{
  title: string;
  authorId: string;
} | null> {
  return prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { title: true, authorId: true },
  });
}

function translateVoteCoreError(err: unknown): never {
  if (err instanceof Error) {
    if (err.message === "self_vote_not_allowed") {
      throw new McpToolError(mcpError("self_vote_not_allowed"));
    }
    if (err.message === "feedback_not_found") {
      throw new McpToolError(mcpError("not_found"));
    }
  }
  throw err;
}

export const voteName = "feedback_center_vote";

export const voteDescription =
  "Cast a vote on a feedback item to upvote it. Cannot vote on your own " +
  "feedback. Calling again removes the vote (toggle behavior matches the " +
  "web UI). Use `feedback_center_unvote` for explicit, idempotent removal.";

export async function voteHandler(
  input: VoteInput,
  ctx: VoteToolContext,
): Promise<VoteToolResult> {
  const feedback = await loadFeedbackTitle(input.feedbackId);
  if (!feedback) {
    throw new McpToolError(mcpError("not_found"));
  }

  let result;
  try {
    result = await voteOnFeedbackCore({
      userId: ctx.userId,
      feedbackId: input.feedbackId,
    });
  } catch (err) {
    translateVoteCoreError(err);
  }

  const voted = result.userVote === 1;
  const action: VoteAction = voted ? "voted" : "unvoted";
  const text = voted
    ? `▲ Voted on **${feedback.title}**. Total: ${result.voteScore} votes.`
    : `Vote removed from **${feedback.title}**. Total: ${result.voteScore} votes.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      voteScore: result.voteScore,
      userVote: result.userVote,
      action,
    },
  };
}

export const voteDefinition = {
  name: voteName,
  description: voteDescription,
  inputSchema,
  handler: voteHandler,
} as const;

export const unvoteName = "feedback_center_unvote";

export const unvoteDescription =
  "Explicitly remove a vote from a feedback item. Idempotent — safe to call " +
  "when no vote exists (returns informative message). Use this instead of " +
  "`feedback_center_vote` when the user clearly says 'unvote' or 'remove my vote'.";

export async function unvoteHandler(
  input: VoteInput,
  ctx: VoteToolContext,
): Promise<VoteToolResult> {
  const feedback = await loadFeedbackTitle(input.feedbackId);
  if (!feedback) {
    throw new McpToolError(mcpError("not_found"));
  }

  const existing = await prisma.vote.findUnique({
    where: {
      userId_feedbackId: {
        userId: ctx.userId,
        feedbackId: input.feedbackId,
      },
    },
    select: { value: true },
  });

  if (!existing || existing.value !== 1) {
    return {
      content: [
        {
          type: "text",
          text: `Not currently voting on **${feedback.title}**. No change made.`,
        },
      ],
      structuredContent: {
        voteScore: await currentVoteScore(input.feedbackId),
        userVote: null,
        action: "no_op",
      },
    };
  }

  let result;
  try {
    result = await voteOnFeedbackCore({
      userId: ctx.userId,
      feedbackId: input.feedbackId,
    });
  } catch (err) {
    translateVoteCoreError(err);
  }

  const text = `Vote removed from **${feedback.title}**. Total: ${result.voteScore} votes.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      voteScore: result.voteScore,
      userVote: null,
      action: "unvoted",
    },
  };
}

async function currentVoteScore(feedbackId: string): Promise<number> {
  const fb = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { voteScore: true },
  });
  return fb?.voteScore ?? 0;
}

export const unvoteDefinition = {
  name: unvoteName,
  description: unvoteDescription,
  inputSchema,
  handler: unvoteHandler,
} as const;
