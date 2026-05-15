/**
 * MCP tool: `feedback_center_request_reopen` — submit a request to reopen a closed
 * feedback item. Admins review and approve or reject.
 *
 * Defers all business logic to `createReopenRequestCore`, which is shared
 * with the web-UI route at `app/api/feedback/[id]/reopen-request/route.ts`.
 * The tool's responsibility is input validation, error translation, and
 * Markdown rendering of the result.
 *
 * Security contract:
 *   - `userId` is taken **only** from `ctx.userId`. The `.strict()` Zod
 *     schema rejects any LLM-supplied `userId` field.
 *   - The closed-state and duplicate-pending checks live in the core; this
 *     tool cannot bypass them.
 */
import { z } from "zod";

import { prisma } from "@/lib/db";
import { createReopenRequestCore } from "@/lib/feedback/reopen-core";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import {
  feedbackIdSchema,
  reopenRequestReasonSchema,
} from "@/lib/validations/schemas";

export const name = "feedback_center_request_reopen";

export const description =
  "Submit a request to reopen a closed feedback item (status: DECLINED, " +
  "COMPLETED, FIXED, or NOT_A_BUG). Provide a clear reason explaining " +
  "what's changed or what wasn't fully resolved. An admin will review and " +
  "approve or reject. You cannot have multiple pending reopen requests for " +
  "the same feedback.";

export const inputSchema = z
  .object({
    feedbackId: feedbackIdSchema,
    reason: reopenRequestReasonSchema,
  })
  .strict();

export type RequestReopenInput = z.infer<typeof inputSchema>;

export interface RequestReopenContext {
  /** Authenticated user id from the PAT — never trust input. */
  userId: string;
}

export interface RequestReopenStructured {
  id: string;
  notificationsSent: number;
}

export type RequestReopenResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: RequestReopenStructured;
};

function translateCoreError(err: unknown): never {
  if (err instanceof Error) {
    if (err.message === "feedback_not_found") {
      throw new McpToolError(mcpError("not_found"));
    }
    if (err.message === "feedback_not_closed") {
      throw new McpToolError(
        mcpError("validation_failed", {
          details: {
            reason:
              "Feedback is not in a closed state. Only DECLINED, COMPLETED, FIXED, or NOT_A_BUG can be reopened.",
          },
        }),
      );
    }
    if (err.message === "reopen_request_already_pending") {
      throw new McpToolError(
        mcpError("validation_failed", {
          details: {
            reason:
              "You already have a pending reopen request for this feedback.",
          },
        }),
      );
    }
  }
  throw err;
}

export async function handler(
  rawInput: unknown,
  ctx: RequestReopenContext,
): Promise<RequestReopenResult> {
  const input = inputSchema.parse(rawInput);

  const feedback = await prisma.feedback.findUnique({
    where: { id: input.feedbackId },
    select: { title: true },
  });
  if (!feedback) {
    throw new McpToolError(mcpError("not_found"));
  }

  let created;
  try {
    created = await createReopenRequestCore({
      userId: ctx.userId,
      feedbackId: input.feedbackId,
      reason: input.reason,
    });
  } catch (err) {
    translateCoreError(err);
  }

  const text = `📩 Reopen request submitted for **${feedback.title}**. An admin will review your reason.`;

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      id: created.id,
      notificationsSent: created.notificationsSent,
    },
  };
}

export const definition = {
  name,
  description,
  inputSchema,
  handler,
} as const;
