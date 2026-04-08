import type {
  FeedbackExportItem,
  ExportMetadata,
  ExportFilters,
} from "@/lib/export/types";

const MARKDOWN_ESCAPE_CHARS = /([#*_`|[\]<>])/g;

export function escapeMarkdown(text: string): string {
  return text.replace(MARKDOWN_ESCAPE_CHARS, "\\$1");
}

export function formatFeedbackMarkdown(
  items: FeedbackExportItem[],
  metadata: ExportMetadata,
  _filters: ExportFilters
): string {
  const sections: string[] = [
    buildHeader(metadata),
    buildSummary(items),
    buildItems(items),
    buildSuggestedPrompts(),
  ];

  return sections.join("\n\n---\n\n") + "\n";
}

function buildHeader(metadata: ExportMetadata): string {
  const platformList = metadata.platformNames.join(", ");
  const limitNote = metadata.limitHit
    ? " (limit reached — showing 500 of total)"
    : "";

  return [
    `# Pulse Feedback Export — ${platformList}`,
    `> Generated: ${metadata.generatedAt} | Items: ${metadata.totalCount}${limitNote}`,
    `> Filters: ${metadata.filterDescription}`,
  ].join("\n");
}

function buildSummary(items: FeedbackExportItem[]): string {
  if (items.length === 0) {
    return "## Summary\n\nNo feedback items match the current filters.";
  }

  const lines: string[] = ["## Summary", ""];
  lines.push(`- **Total items**: ${items.length}`);

  // Breakdown by type
  const typeCounts = countBy(items, (i) => i.type);
  const typeBreakdown = Object.entries(typeCounts)
    .map(([type, count]) => `${formatLabel(type)}: ${count}`)
    .join(", ");
  lines.push(`- **By type**: ${typeBreakdown}`);

  // Breakdown by status
  const statusCounts = countBy(items, (i) => i.status);
  const statusBreakdown = Object.entries(statusCounts)
    .map(([status, count]) => `${formatLabel(status)}: ${count}`)
    .join(", ");
  lines.push(`- **By status**: ${statusBreakdown}`);

  // Top voted
  const topVoted = items.reduce((max, item) =>
    item.voteScore > max.voteScore ? item : max
  );
  lines.push(
    `- **Top voted**: "${escapeMarkdown(topVoted.title)}" (${topVoted.voteScore} votes)`
  );

  // Most discussed (only if any item has comments)
  const mostDiscussed = items.reduce((max, item) =>
    item.comments.length > max.comments.length ? item : max
  );
  if (mostDiscussed.comments.length > 0) {
    lines.push(
      `- **Most discussed**: "${escapeMarkdown(mostDiscussed.title)}" (${mostDiscussed.comments.length} comments)`
    );
  }

  return lines.join("\n");
}

function buildItems(items: FeedbackExportItem[]): string {
  if (items.length === 0) {
    return "## Feedback Items\n\nNo feedback items match the current filters.";
  }

  const header = "## Feedback Items";
  const itemBlocks = items.map((item, index) => buildSingleItem(item, index + 1));
  return [header, "", ...itemBlocks].join("\n\n");
}

function buildSingleItem(item: FeedbackExportItem, index: number): string {
  const lines: string[] = [];

  lines.push(`### ${index}. ${escapeMarkdown(item.title)}`);
  lines.push("");
  lines.push(
    `- **Type**: ${formatLabel(item.type)} | **Status**: ${formatLabel(item.status)} | **Votes**: ${item.voteScore}`
  );

  if (item.labels.length > 0) {
    lines.push(`- **Labels**: ${item.labels.join(", ")}`);
  }

  lines.push(`- **Submitted**: ${item.createdAt} by ${escapeMarkdown(item.authorName)}`);

  if (item.resolvedAt) {
    lines.push(`- **Resolved**: ${item.resolvedAt}`);
  }

  // Description (truncated to 500 chars)
  const description = item.description.length > 500
    ? item.description.slice(0, 500) + "..."
    : item.description;
  lines.push("");
  lines.push(escapeMarkdown(description));

  // Comments
  if (item.comments.length > 0) {
    lines.push("");
    lines.push(`#### Comments (${item.comments.length})`);
    lines.push("");
    for (const comment of item.comments) {
      const officialTag = comment.isOfficial ? " (Official)" : "";
      lines.push(
        `> **${escapeMarkdown(comment.authorName)}**${officialTag} — ${comment.createdAt}`
      );
      lines.push(`> ${escapeMarkdown(comment.content)}`);
      lines.push("");
    }
  }

  return lines.join("\n");
}

function buildSuggestedPrompts(): string {
  return [
    "## Suggested Prompts",
    "",
    "_You can ask your LLM:_",
    '- "Summarise the key themes across this feedback"',
    '- "Help me triage these items by urgency and impact"',
    '- "What patterns do you see in the bug reports?"',
    '- "Draft a weekly feedback summary for stakeholders"',
  ].join("\n");
}

export function buildFilterDescription(filters: ExportFilters): string {
  const parts: string[] = [];

  if (filters.statuses.length > 0) {
    parts.push(`Status: ${filters.statuses.map(formatLabel).join(", ")}`);
  }

  if (filters.types.length > 0) {
    parts.push(`Type: ${filters.types.map(formatLabel).join(", ")}`);
  }

  if (filters.dateFrom && filters.dateTo) {
    parts.push(`Date: ${filters.dateFrom} to ${filters.dateTo}`);
  } else if (filters.dateFrom) {
    parts.push(`Date: from ${filters.dateFrom}`);
  } else if (filters.dateTo) {
    parts.push(`Date: until ${filters.dateTo}`);
  }

  if (filters.labels.length > 0) {
    parts.push(`Labels: ${filters.labels.join(", ")}`);
  }

  if (filters.search) {
    parts.push(`Search: '${filters.search}'`);
  }

  return parts.length > 0 ? parts.join(" | ") : "None";
}

function formatLabel(value: string): string {
  return value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of items) {
    const key = keyFn(item);
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}
