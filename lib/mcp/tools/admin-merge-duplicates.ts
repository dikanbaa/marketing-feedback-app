/**
 * MCP tool: `feedback_center_merge_duplicates` — admin-only. Mark feedback B as a
 * duplicate of feedback A.
 *
 * Defers all transactional work to `mergeDuplicateFeedbackCore`. The tool's
 * responsibility is input validation, defense-in-depth admin re-check, error
 * translation, and Markdown rendering.
 *
 * Security contract:
 *   - `userId` comes **only** from `ctx.userId`. The `.strict()` Zod schema
 *     rejects any LLM-supplied `userId`/`adminUserId`.
 *   - The auth resolver (`requireScopes(...feedback:admin)`) re-fetches the
 *     live `User.role` from the DB. We additionally re-check here as
 *     defense-in-depth — token state + DB role state must both still be ADMIN
 *     at the moment of the merge.
 *   - This operation is **NOT REVERSIBLE** through the MCP API. The web UI
 *     has its own un-merge flow at `/admin/feedback/...`.
 *
 * Non-destructive:
 *   - Comments and watchers stay attached to B.
 *   - B's votes are NOT deleted; A receives only the deduped delta.
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { mergeDuplicateFeedbackCore } from "@/lib/feedback/merge-core";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { feedbackIdSchema } from "@/lib/validations/schemas";

export const name = "feedback_center_merge_duplicates";

export const description =
  "**[Admin only]** Mark feedback B as a duplicate of feedback A. " +
  "Migrates votes from B to A (deduped by user — users who already voted " +
  "on A are skipped). B's status is set to DECLINED with `duplicateOfId` " +
  "pointing to A. Comments and watchers stay on B. Optional `note` is " +
  "posted as an official comment on B. Notifies B's author. " +
  "NOT REVERSIBLE via API.";

export const inputSchema = z
  .object({
    primaryId: feedbackIdSchema,
    duplicateId: feedbackIdSchema,
    note: z.string().min(0).max(2000).optional(),
  })
  .strict()
  .refine((v) => v.primaryId !== v.duplicateId, {
    message: "primaryId and duplicateId must differ",
    path: ["duplicateId"],
  });

export type MergeDuplicatesInput = z.infer<typeof inputSchema>;

export interface MergeDuplicatesContext {
  userId: string;
}

export interface MergeDuplicatesStructured {
  primaryId: string;
  duplicateId: string;
  primaryVoteScore: number;
  votesMigrated: number;
  votesSkippedDueToConflict: number;
  notificationsSent: number;
  officialCommentId?: string;
}

export type MergeDuplicatesResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: MergeDuplicatesStructured;
};

async function assertCallerIsAdmin(userId: string): Promise<void> {
  const fresh = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!fresh || fresh.role !== "ADMIN") {
    throw new McpToolError(mcpError("admin_required"));
  }
}

function translateCoreError(err: unknown): never {
  if (err instanceof Error) {
    if (err.message === "self_merge") {
      throw new McpToolError(
        mcpError("validation_failed", {
          details: {
            reason: "primaryId and duplicateId must differ.",
          },
        }),
      );
    }
    if (err.message === "feedback_not_found") {
      throw new McpToolError(mcpError("not_found"));
    }
    if (err.message === "already_merged") {
      throw new McpToolError(
        mcpError("validation_failed", {
          details: {
            reason:
              "Either feedback B is already declined as a duplicate, or " +
              "feedback A is itself a duplicate of another item.",
          },
        }),
      );
    }
  }
  throw err;
}

export async function handler(
  rawInput: unknown,
  ctx: MergeDuplicatesContext,
): Promise<MergeDuplicatesResult> {
  const input = inputSchema.parse(rawInput);

  await assertCallerIsAdmin(ctx.userId);

  let result;
  try {
    result = await mergeDuplicateFeedbackCore({
      adminUserId: ctx.userId,
      primaryId: input.primaryId,
      duplicateId: input.duplicateId,
      note: input.note,
    });
  } catch (err) {
    translateCoreError(err);
  }

  const skipNote =
    result.votesSkippedDueToConflict > 0
      ? ` (${result.votesSkippedDueToConflict} skipped — already voted on A)`
      : "";
  const text =
    `🔗 Merged **${result.duplicate.title}** into ` +
    `**${result.primary.title}**. ` +
    `A vote score: ${result.primary.voteScore}. ` +
    `${result.votesMigrated} vote${result.votesMigrated === 1 ? "" : "s"} ` +
    `migrated${skipNote}.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      primaryId: result.primary.id,
      duplicateId: result.duplicate.id,
      primaryVoteScore: result.primary.voteScore,
      votesMigrated: result.votesMigrated,
      votesSkippedDueToConflict: result.votesSkippedDueToConflict,
      notificationsSent: result.notificationsSent,
      officialCommentId: result.officialCommentId,
    },
  };
}

export const definition = {
  name,
  description,
  inputSchema,
  handler,
} as const;
