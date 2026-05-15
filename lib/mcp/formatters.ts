import type {
  ExternalComment,
  ExternalFeedbackDetail,
  ExternalFeedbackItem,
  ExternalPlatform,
} from "@/lib/external/types";

export const STATUS_PRESENTATION = {
  NEW: { emoji: "⚪", label: "New" },
  UNDER_REVIEW: { emoji: "🔍", label: "Under Review" },
  PLANNED: { emoji: "🟡", label: "Planned" },
  IN_PROGRESS: { emoji: "🔵", label: "In Progress" },
  COMPLETED: { emoji: "✅", label: "Completed" },
  FIXED: { emoji: "🛠️", label: "Fixed" },
  SHIPPED: { emoji: "🚀", label: "Shipped" },
  DECLINED: { emoji: "🔴", label: "Declined" },
  NOT_A_BUG: { emoji: "ℹ️", label: "Not a Bug" },
} as const;

export const TYPE_PRESENTATION = {
  BUG: { emoji: "🐛", label: "Bug" },
  FEATURE: { emoji: "✨", label: "Feature" },
  IMPROVEMENT: { emoji: "📈", label: "Improvement" },
  SUCCESS: { emoji: "🎉", label: "Success" },
  OTHER: { emoji: "💭", label: "Other" },
} as const;

export const PLATFORM_STATUS_PRESENTATION = {
  OPERATIONAL: { emoji: "🟢", label: "Operational" },
  DEGRADED: { emoji: "🟡", label: "Degraded" },
  PARTIAL_OUTAGE: { emoji: "🟠", label: "Partial Outage" },
  MAJOR_OUTAGE: { emoji: "🔴", label: "Major Outage" },
  MAINTENANCE: { emoji: "🛠️", label: "Maintenance" },
} as const;

export const ROADMAP_STATUS_PRESENTATION = {
  DRAFT: { emoji: "📝", label: "Draft" },
  PUBLISHED: { emoji: "📣", label: "Published" },
  ARCHIVED: { emoji: "🗄️", label: "Archived" },
} as const;

export const ROADMAP_ITEM_PRESENTATION = {
  FEEDBACK: { emoji: "💡", label: "Feedback" },
  CUSTOM: { emoji: "🧭", label: "Initiative" },
  GITHUB_ISSUE: { emoji: "🐙", label: "GitHub Issue" },
} as const;

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const statusPill = (status: string): string => {
  const p =
    STATUS_PRESENTATION[status as keyof typeof STATUS_PRESENTATION] ?? {
      emoji: "•",
      label: status,
    };
  return `${p.emoji} ${p.label}`;
};

const typeBadge = (type: string): string => {
  const p = TYPE_PRESENTATION[type as keyof typeof TYPE_PRESENTATION] ?? {
    emoji: "•",
    label: type,
  };
  return `${p.emoji} ${p.label}`;
};

const platformStatusPill = (status: string): string => {
  const p =
    PLATFORM_STATUS_PRESENTATION[
      status as keyof typeof PLATFORM_STATUS_PRESENTATION
    ] ?? { emoji: "•", label: status };
  return `${p.emoji} ${p.label}`;
};

const roadmapStatusPill = (status: string): string => {
  const p =
    ROADMAP_STATUS_PRESENTATION[
      status as keyof typeof ROADMAP_STATUS_PRESENTATION
    ] ?? { emoji: "•", label: status };
  return `${p.emoji} ${p.label}`;
};

const roadmapItemEmoji = (kind: "FEEDBACK" | "CUSTOM" | "GITHUB_ISSUE"): string =>
  ROADMAP_ITEM_PRESENTATION[kind].emoji;

const escapeTableCell = (s: string): string =>
  s.replace(/\|/g, "\\|").replace(/\n/g, " ").trim();

const trimSlashes = (s: string): string => s.replace(/\/+$/, "");

const feedbackUrl = (baseUrl: string, id: string): string =>
  `${trimSlashes(baseUrl)}/feedback/${id}`;

const platformUrl = (baseUrl: string, slug: string): string =>
  `${trimSlashes(baseUrl)}/platforms/${slug}`;

export const formatRelativeTime = (iso: string): string => {
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return iso;
  const now = new Date();
  const diffMs = now.getTime() - then.getTime();
  const diffSec = Math.round(diffMs / 1000);

  if (diffSec < 0) {
    return formatAbsoluteShort(then, now);
  }
  if (diffSec < 60) return "just now";

  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} day${diffDay === 1 ? "" : "s"} ago`;

  return formatAbsoluteShort(then, now);
};

const formatAbsoluteShort = (date: Date, now: Date): string => {
  const month = MONTH_ABBR[date.getUTCMonth()];
  const day = date.getUTCDate();
  const year = date.getUTCFullYear();
  if (year === now.getUTCFullYear()) return `${month} ${day}`;
  return `${month} ${day}, ${year}`;
};

const renderLabels = (labels: string[]): string =>
  labels.length === 0 ? "" : labels.map((l) => `\`${l}\``).join(" ");

const summarizeLatestComment = (comments: ExternalComment[]): string | null => {
  if (comments.length === 0) return null;
  const latest = [...comments].sort(
    (a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];
  return `💬 ${comments.length} comment${
    comments.length === 1 ? "" : "s"
  } — latest by ${latest.authorName} ${formatRelativeTime(latest.createdAt)}`;
};

export const formatFeedbackCard = (
  item: ExternalFeedbackDetail,
  baseUrl: string,
): string => {
  const lines: string[] = [];
  lines.push(`### [${item.title}](${feedbackUrl(baseUrl, item.id)})`);

  const meta = [
    statusPill(item.status),
    typeBadge(item.type),
    `▲ ${item.voteScore}`,
  ].join("  ·  ");
  lines.push(meta);

  lines.push(
    `**${item.platformName}** · by ${item.authorName} · ${formatRelativeTime(item.lastActivityAt)}`,
  );

  if (item.labels.length > 0) {
    lines.push(renderLabels(item.labels));
  }

  lines.push("");
  const blockquoted = item.description
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  lines.push(blockquoted);

  const commentSummary = summarizeLatestComment(item.comments);
  if (commentSummary) {
    lines.push("");
    lines.push(commentSummary);
  } else if (item.commentCount === 0) {
    lines.push("");
    lines.push("💬 No comments yet — be the first to weigh in.");
  }

  return lines.join("\n");
};

const formatFeedbackCompactCard = (
  item: ExternalFeedbackItem,
  baseUrl: string,
  showPlatform: boolean,
): string => {
  const lines: string[] = [];
  lines.push(`### [${item.title}](${feedbackUrl(baseUrl, item.id)})`);
  const meta = [
    statusPill(item.status),
    typeBadge(item.type),
    `▲ ${item.voteScore}`,
  ].join("  ·  ");
  lines.push(meta);

  const trail: string[] = [];
  if (showPlatform) trail.push(`**${item.platformName}**`);
  trail.push(`by ${item.authorName}`);
  trail.push(formatRelativeTime(item.lastActivityAt));
  if (item.commentCount > 0) {
    trail.push(`💬 ${item.commentCount}`);
  }
  lines.push(trail.join(" · "));
  return lines.join("\n");
};

export const formatFeedbackList = (
  items: ExternalFeedbackItem[],
  baseUrl: string,
  opts: { showPlatform?: boolean; total?: number } = {},
): string => {
  const showPlatform = opts.showPlatform ?? true;

  if (items.length === 0) {
    return "No matching feedback yet. Try broadening the filters or check back soon.";
  }

  let body: string;
  if (items.length <= 5) {
    body = items
      .map((item) => formatFeedbackCompactCard(item, baseUrl, showPlatform))
      .join("\n\n");
  } else {
    const headers = ["Title", "Type", "Status", "Votes"];
    if (showPlatform) headers.push("Platform");
    headers.push("Last Activity");

    const headerRow = `| ${headers.join(" | ")} |`;
    const sepRow = `| ${headers.map(() => "---").join(" | ")} |`;
    const rows = items.map((item) => {
      const cells = [
        `[${escapeTableCell(item.title)}](${feedbackUrl(baseUrl, item.id)})`,
        typeBadge(item.type),
        statusPill(item.status),
        `▲ ${item.voteScore}`,
      ];
      if (showPlatform) cells.push(escapeTableCell(item.platformName));
      cells.push(formatRelativeTime(item.lastActivityAt));
      return `| ${cells.join(" | ")} |`;
    });
    body = [headerRow, sepRow, ...rows].join("\n");
  }

  if (opts.total !== undefined && opts.total > items.length) {
    return `${body}\n\n_Showing ${items.length} of ${opts.total} — refine filters to narrow results._`;
  }
  return body;
};

export const formatPlatformList = (
  platforms: ExternalPlatform[],
  baseUrl: string,
): string => {
  if (platforms.length === 0) {
    return "No platforms registered yet.";
  }

  if (platforms.length <= 3) {
    return platforms
      .map((p) => {
        const lines: string[] = [];
        lines.push(`### [${p.name}](${platformUrl(baseUrl, p.slug)})`);
        lines.push(
          `${platformStatusPill(p.serviceStatus)}  ·  **${p.openCount}** open  ·  ${p.feedbackCount} total`,
        );
        if (p.description) {
          lines.push("");
          lines.push(`> ${p.description}`);
        }
        return lines.join("\n");
      })
      .join("\n\n");
  }

  const header = "| Platform | Status | Open | Total |";
  const sep = "| --- | --- | --- | --- |";
  const rows = platforms.map(
    (p) =>
      `| [${escapeTableCell(p.name)}](${platformUrl(baseUrl, p.slug)}) | ${platformStatusPill(p.serviceStatus)} | ${p.openCount} | ${p.feedbackCount} |`,
  );
  return [header, sep, ...rows].join("\n");
};

interface RoadmapItemInput {
  kind: "FEEDBACK" | "CUSTOM" | "GITHUB_ISSUE";
  title: string;
  url?: string;
  status?: string;
}

interface RoadmapReleaseInput {
  name: string;
  status: string;
  targetDate: string | null;
  items: RoadmapItemInput[];
}

const formatTargetDate = (iso: string | null): string => {
  if (!iso) return "Date TBD";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Date TBD";
  const now = new Date();
  return formatAbsoluteShort(d, now);
};

const formatRoadmapItem = (item: RoadmapItemInput): string => {
  const emoji = roadmapItemEmoji(item.kind);
  const titlePart = item.url
    ? `[${item.title}](${item.url})`
    : item.title;
  const statusPart = item.status ? ` — ${statusPill(item.status)}` : "";
  return `- ${emoji} ${titlePart}${statusPart}`;
};

export const formatRoadmap = (
  releases: RoadmapReleaseInput[],
  baseUrl: string,
): string => {
  void baseUrl;
  if (releases.length === 0) {
    return "🗺️ Roadmap is wide open. No releases planned yet — be the first to suggest one.";
  }

  return releases
    .map((release) => {
      const lines: string[] = [];
      lines.push(`## ${release.name}`);
      lines.push(
        `${roadmapStatusPill(release.status)}  ·  🎯 ${formatTargetDate(release.targetDate)}  ·  ${release.items.length} item${release.items.length === 1 ? "" : "s"}`,
      );
      lines.push("");
      if (release.items.length === 0) {
        lines.push("_No items committed to this release yet._");
      } else {
        lines.push(...release.items.map(formatRoadmapItem));
      }
      return lines.join("\n");
    })
    .join("\n\n");
};

interface MyActivityInput {
  stats: { points: number; rank?: number } | null;
  badges: Array<{ key: string; earnedAt: string }>;
  authored: ExternalFeedbackItem[];
  voted: ExternalFeedbackItem[];
  watching: ExternalFeedbackItem[];
  commented: ExternalFeedbackItem[];
}

const renderActivitySection = (
  heading: string,
  items: ExternalFeedbackItem[],
  baseUrl: string,
  emptyHint: string,
): string => {
  const lines: string[] = [];
  lines.push(`### ${heading}`);
  if (items.length === 0) {
    lines.push(`_${emptyHint}_`);
    return lines.join("\n");
  }
  for (const item of items) {
    lines.push(
      `- ${statusPill(item.status)} [${item.title}](${feedbackUrl(baseUrl, item.id)}) · ▲ ${item.voteScore} · ${formatRelativeTime(item.lastActivityAt)}`,
    );
  }
  return lines.join("\n");
};

export const formatMyActivity = (
  data: MyActivityInput,
  baseUrl: string,
): string => {
  const sections: string[] = [];

  sections.push("# Your Feedback Center");

  if (data.stats) {
    const rankPart =
      data.stats.rank !== undefined ? `  ·  🏆 Rank #${data.stats.rank}` : "";
    sections.push(`⚡ **${data.stats.points.toLocaleString()} points**${rankPart}`);
  } else {
    sections.push(
      "⚡ No points yet — submit feedback, vote, or comment to start earning.",
    );
  }

  if (data.badges.length > 0) {
    const badgeLines = data.badges.map(
      (b) => `- 🎖️ \`${b.key}\` — earned ${formatRelativeTime(b.earnedAt)}`,
    );
    sections.push(["### Badges", ...badgeLines].join("\n"));
  }

  sections.push(
    renderActivitySection(
      "Authored",
      data.authored,
      baseUrl,
      "You haven't filed any feedback yet.",
    ),
  );
  sections.push(
    renderActivitySection(
      "Voted",
      data.voted,
      baseUrl,
      "No votes cast yet.",
    ),
  );
  sections.push(
    renderActivitySection(
      "Watching",
      data.watching,
      baseUrl,
      "Not watching anything yet.",
    ),
  );
  sections.push(
    renderActivitySection(
      "Commented",
      data.commented,
      baseUrl,
      "No comments yet.",
    ),
  );

  return sections.join("\n\n");
};
