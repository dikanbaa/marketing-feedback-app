"use server";

import { requireAdmin } from "@/lib/authz";
import { exportFiltersSchema } from "@/lib/export/types";
import { queryExportFeedback } from "@/lib/export/query-export-feedback";
import { formatFeedbackMarkdown } from "@/lib/export/format-feedback-markdown";

export async function exportFeedback(rawInput: unknown) {
  await requireAdmin();
  const filters = exportFiltersSchema.parse(rawInput);
  const { items, metadata } = await queryExportFeedback(filters);
  const markdown = formatFeedbackMarkdown(items, metadata, filters);

  const date = new Date().toISOString().split("T")[0];
  const slug = metadata.platformNames.length === 1
    ? metadata.platformNames[0].toLowerCase().replace(/\s+/g, "-")
    : "all";
  const fileName = `pulse-export-${slug}-${date}.md`;

  return {
    markdown,
    metadata: {
      totalCount: metadata.totalCount,
      limitHit: metadata.limitHit,
      fileName,
    },
  };
}
