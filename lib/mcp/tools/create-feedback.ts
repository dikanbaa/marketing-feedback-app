import { z } from "zod";

import type { ExternalFeedbackItem } from "@/lib/external/types";
import {
  createFeedbackCore,
  CreateFeedbackCoreError,
} from "@/lib/feedback/create-core";
import { feedbackTypeSchema } from "@/lib/feedback/types";
import { SUCCESS_SUBTYPES } from "@/lib/feedback/success-subtype";
import { McpToolError, mcpError } from "@/lib/mcp/errors";
import { formatFeedbackCard } from "@/lib/mcp/formatters";
import { platformSlugSchema } from "@/lib/validations/schemas";

export const name = "feedback_center_create_feedback";

export const description =
  "Submit a new feedback item — bug, feature request, improvement, or " +
  "success story. Use this when the user describes something they want " +
  "filed in Feedback Center. Always confirm the platform slug first via " +
  "`feedback_center_list_platforms`. If Feedback Center spots a likely duplicate, you'll get " +
  "a friendly suggestion to comment on the existing item; pass " +
  "`forceCreate: true` only if the user truly wants a separate entry.";

export const inputSchema = z
  .object({
    platformSlug: platformSlugSchema,
    type: feedbackTypeSchema,
    title: z.string().min(3).max(200),
    description: z.string().min(10).max(10_000),
    successSubtype: z.enum(SUCCESS_SUBTYPES).optional(),
    labels: z.array(z.string().min(1)).max(10).optional(),
    forceCreate: z.boolean().default(false),
  })
  .strict();

export type CreateFeedbackInput = z.input<typeof inputSchema>;
export type CreateFeedbackParsed = z.output<typeof inputSchema>;

export interface CreateFeedbackContext {
  userId: string;
  baseUrl: string;
}

export type CreateFeedbackToolResult =
  | {
      content: Array<{ type: "text"; text: string }>;
      structuredContent: {
        kind: "created";
        feedback: ExternalFeedbackItem;
        typeWasInferred: boolean;
        droppedLabels: string[];
      };
    }
  | {
      content: Array<{ type: "text"; text: string }>;
      structuredContent: {
        kind: "duplicate";
        existing: ExternalFeedbackItem;
        similarity: number;
        reason: string;
      };
    };

function feedbackUrl(baseUrl: string, id: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return `${trimmed}/feedback/${id}`;
}

function formatDuplicateMarkdown(
  existing: ExternalFeedbackItem,
  similarity: number,
  reason: string,
  baseUrl: string,
): string {
  const pct = Math.round(similarity * 100);
  const lines: string[] = [];
  lines.push(
    `🪞 **Looks like a duplicate** — ${pct}% match with [${existing.title}](${feedbackUrl(baseUrl, existing.id)}) on **${existing.platformName}**.`,
  );
  if (reason && reason.trim().length > 0) {
    lines.push("");
    lines.push(`> ${reason.trim()}`);
  }
  lines.push("");
  lines.push(
    "Comment on the existing item with `feedback_center_comment` so the conversation stays in one place. " +
      "If this really is a separate report, retry with `forceCreate: true`.",
  );
  return lines.join("\n");
}

function formatCreatedMarkdown(
  feedback: ExternalFeedbackItem,
  baseUrl: string,
  opts: { typeWasInferred: boolean; droppedLabels: string[] },
): string {
  const card = formatFeedbackCard(
    {
      ...feedback,
      voteCount: 0,
      duplicateOfId: null,
      comments: [],
    },
    baseUrl,
  );
  const notes: string[] = [];
  notes.push("");
  notes.push(`✅ Created at ${feedbackUrl(baseUrl, feedback.id)}`);
  if (opts.typeWasInferred) {
    notes.push(`🤖 Type set to **${feedback.type}** based on the title and description.`);
  }
  if (opts.droppedLabels.length > 0) {
    notes.push(
      `⚠️ Skipped unknown label${opts.droppedLabels.length > 1 ? "s" : ""}: ${opts.droppedLabels
        .map((n) => `\`${n}\``)
        .join(", ")}.`,
    );
  }
  return `${card}\n${notes.join("\n")}`;
}

export async function handler(
  input: CreateFeedbackParsed,
  ctx: CreateFeedbackContext,
): Promise<CreateFeedbackToolResult> {
  let result;
  try {
    result = await createFeedbackCore({
      userId: ctx.userId,
      platformSlug: input.platformSlug,
      type: input.type,
      title: input.title,
      description: input.description,
      successSubtype: input.successSubtype ?? null,
      labelNames: input.labels,
      forceCreate: input.forceCreate,
    });
  } catch (err) {
    if (
      err instanceof CreateFeedbackCoreError &&
      err.code === "platform_not_found"
    ) {
      throw new McpToolError(mcpError("not_found"));
    }
    throw err;
  }

  if (result.kind === "duplicate") {
    const text = formatDuplicateMarkdown(
      result.existing,
      result.similarity,
      result.reason,
      ctx.baseUrl,
    );
    return {
      content: [{ type: "text", text }],
      structuredContent: {
        kind: "duplicate",
        existing: result.existing,
        similarity: result.similarity,
        reason: result.reason,
      },
    };
  }

  const text = formatCreatedMarkdown(result.feedback, ctx.baseUrl, {
    typeWasInferred: result.typeWasInferred,
    droppedLabels: result.droppedLabels,
  });

  return {
    content: [{ type: "text", text }],
    structuredContent: {
      kind: "created",
      feedback: result.feedback,
      typeWasInferred: result.typeWasInferred,
      droppedLabels: result.droppedLabels,
    },
  };
}

export const definition = {
  name,
  description,
  inputSchema,
  handler,
} as const;
