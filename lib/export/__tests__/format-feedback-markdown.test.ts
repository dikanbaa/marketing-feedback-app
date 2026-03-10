import { describe, it, expect } from "vitest";
import {
  formatFeedbackMarkdown,
  escapeMarkdown,
  buildFilterDescription,
} from "../format-feedback-markdown";
import type {
  FeedbackExportItem,
  ExportMetadata,
  ExportFilters,
  ExportComment,
} from "../types";

function makeComment(overrides = {}): ExportComment {
  return {
    content: "Test comment",
    authorName: "Commenter",
    isOfficial: false,
    createdAt: "2026-03-02T00:00:00Z",
    ...overrides,
  };
}

function makeItem(overrides = {}): FeedbackExportItem {
  return {
    id: "test-1",
    title: "Test Feedback",
    description: "Test description",
    type: "FEATURE",
    status: "NEW",
    voteScore: 5,
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
    resolvedAt: null,
    authorName: "Test User",
    platformName: "Test Platform",
    labels: [],
    comments: [],
    ...overrides,
  };
}

function makeMetadata(overrides = {}): ExportMetadata {
  return {
    generatedAt: "2026-03-10T00:00:00Z",
    platformNames: ["Test Platform"],
    filterDescription: "None",
    totalCount: 1,
    limitHit: false,
    ...overrides,
  };
}

function makeFilters(overrides = {}): ExportFilters {
  return {
    platformIds: [],
    types: [],
    statuses: [],
    dateFrom: null,
    dateTo: null,
    search: "",
    labels: [],
    ...overrides,
  };
}

describe("formatFeedbackMarkdown", () => {
  it("returns markdown with empty items", () => {
    const items: FeedbackExportItem[] = [];
    const metadata = makeMetadata({ totalCount: 0 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("# Pulse Feedback Export");
    expect(result).toContain("No feedback items match");
  });

  it("returns markdown with single item", () => {
    const items = [makeItem()];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("# Pulse Feedback Export");
    expect(result).toContain("## Summary");
    expect(result).toContain("### 1. Test Feedback");
    expect(result).toContain("## Suggested Prompts");
  });

  it("numbers multiple items correctly", () => {
    const items = [
      makeItem({ id: "1", title: "First" }),
      makeItem({ id: "2", title: "Second" }),
      makeItem({ id: "3", title: "Third" }),
    ];
    const metadata = makeMetadata({ totalCount: 3 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("### 1. First");
    expect(result).toContain("### 2. Second");
    expect(result).toContain("### 3. Third");
  });

  it("includes comments section when item has comments", () => {
    const items = [
      makeItem({
        comments: [
          makeComment({ content: "Great idea!" }),
          makeComment({ content: "We agree" }),
        ],
      }),
    ];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("#### Comments (2)");
    expect(result).toContain("Great idea!");
    expect(result).toContain("We agree");
  });

  it("excludes comments section when item has no comments", () => {
    const items = [makeItem({ comments: [] })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).not.toContain("#### Comments");
  });

  it("marks official comments with (Official) tag", () => {
    const items = [
      makeItem({
        comments: [makeComment({ isOfficial: true, authorName: "Admin" })],
      }),
    ];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("**Admin** (Official)");
  });

  it("escapes special markdown characters in title", () => {
    const items = [makeItem({ title: "# Title with * special _ chars" })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("\\# Title with \\* special \\_ chars");
  });

  it("escapes special markdown characters in description", () => {
    const items = [makeItem({ description: "Description with | pipe and [brackets]" })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("\\| pipe and \\[brackets\\]");
  });

  it("includes limit reached note when limitHit is true", () => {
    const items = [makeItem()];
    const metadata = makeMetadata({ limitHit: true });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("limit reached");
  });

  it("includes summary stats breakdown by type", () => {
    const items = [
      makeItem({ type: "BUG" }),
      makeItem({ type: "FEATURE" }),
      makeItem({ type: "FEATURE" }),
    ];
    const metadata = makeMetadata({ totalCount: 3 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("By type");
    expect(result).toContain("Bug: 1");
    expect(result).toContain("Feature: 2");
  });

  it("includes summary stats breakdown by status", () => {
    const items = [
      makeItem({ status: "NEW" }),
      makeItem({ status: "PLANNED" }),
      makeItem({ status: "PLANNED" }),
    ];
    const metadata = makeMetadata({ totalCount: 3 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("By status");
    expect(result).toContain("New: 1");
    expect(result).toContain("Planned: 2");
  });

  it("includes top voted item in summary", () => {
    const items = [
      makeItem({ title: "Low votes", voteScore: 5 }),
      makeItem({ title: "High votes", voteScore: 50 }),
    ];
    const metadata = makeMetadata({ totalCount: 2 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("Top voted");
    expect(result).toContain("High votes");
    expect(result).toContain("50 votes");
  });

  it("includes most discussed item in summary when comments exist", () => {
    const items = [
      makeItem({ title: "Few comments", comments: [makeComment()] }),
      makeItem({
        title: "Many comments",
        comments: [makeComment(), makeComment(), makeComment()],
      }),
    ];
    const metadata = makeMetadata({ totalCount: 2 });
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("Most discussed");
    expect(result).toContain("Many comments");
    expect(result).toContain("3 comments");
  });

  it("excludes most discussed from summary when no comments exist", () => {
    const items = [makeItem({ comments: [] })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).not.toContain("Most discussed");
  });

  it("includes resolved date when present", () => {
    const items = [makeItem({ resolvedAt: "2026-03-05T00:00:00Z" })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("**Resolved**: 2026-03-05T00:00:00Z");
  });

  it("excludes resolved date when null", () => {
    const items = [makeItem({ resolvedAt: null })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).not.toContain("Resolved:");
  });

  it("includes labels when present", () => {
    const items = [makeItem({ labels: ["UI", "Performance"] })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("**Labels**: UI, Performance");
  });

  it("excludes labels section when empty", () => {
    const items = [makeItem({ labels: [] })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).not.toContain("Labels:");
  });

  it("truncates description to 500 characters", () => {
    const longDesc = "a".repeat(600);
    const items = [makeItem({ description: longDesc })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("a".repeat(500) + "...");
    expect(result).not.toContain("a".repeat(501));
  });

  it("does not truncate description under 500 characters", () => {
    const shortDesc = "Short description";
    const items = [makeItem({ description: shortDesc })];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain(shortDesc);
    expect(result).not.toContain("...");
  });

  it("includes suggested prompts section", () => {
    const items = [makeItem()];
    const metadata = makeMetadata();
    const filters = makeFilters();

    const result = formatFeedbackMarkdown(items, metadata, filters);

    expect(result).toContain("## Suggested Prompts");
    expect(result).toContain("Summarise the key themes");
    expect(result).toContain("triage these items");
    expect(result).toContain("patterns");
    expect(result).toContain("weekly feedback summary");
  });
});

describe("escapeMarkdown", () => {
  it("escapes hash symbols", () => {
    expect(escapeMarkdown("# Title")).toBe("\\# Title");
  });

  it("escapes asterisks", () => {
    expect(escapeMarkdown("*bold*")).toBe("\\*bold\\*");
  });

  it("escapes underscores", () => {
    expect(escapeMarkdown("_italic_")).toBe("\\_italic\\_");
  });

  it("escapes backticks", () => {
    expect(escapeMarkdown("`code`")).toBe("\\`code\\`");
  });

  it("escapes pipes", () => {
    expect(escapeMarkdown("a | b")).toBe("a \\| b");
  });

  it("escapes brackets", () => {
    expect(escapeMarkdown("[link]")).toBe("\\[link\\]");
  });

  it("escapes angle brackets", () => {
    expect(escapeMarkdown("<tag>")).toBe("\\<tag\\>");
  });

  it("escapes multiple special characters", () => {
    expect(escapeMarkdown("# *_`|[]<>")).toBe("\\# \\*\\_\\`\\|\\[\\]\\<\\>");
  });

  it("leaves normal text unchanged", () => {
    expect(escapeMarkdown("Normal text")).toBe("Normal text");
  });
});

describe("buildFilterDescription", () => {
  it("returns 'None' when no filters applied", () => {
    const filters = makeFilters();
    expect(buildFilterDescription(filters)).toBe("None");
  });

  it("includes status filter", () => {
    const filters = makeFilters({ statuses: ["NEW", "PLANNED"] });
    expect(buildFilterDescription(filters)).toContain("Status: New, Planned");
  });

  it("includes type filter", () => {
    const filters = makeFilters({ types: ["BUG", "FEATURE"] });
    expect(buildFilterDescription(filters)).toContain("Type: Bug, Feature");
  });

  it("includes date range filter", () => {
    const filters = makeFilters({
      dateFrom: "2026-03-01",
      dateTo: "2026-03-31",
    });
    expect(buildFilterDescription(filters)).toContain(
      "Date: 2026-03-01 to 2026-03-31"
    );
  });

  it("includes date from filter only", () => {
    const filters = makeFilters({ dateFrom: "2026-03-01" });
    expect(buildFilterDescription(filters)).toContain("Date: from 2026-03-01");
  });

  it("includes date to filter only", () => {
    const filters = makeFilters({ dateTo: "2026-03-31" });
    expect(buildFilterDescription(filters)).toContain("Date: until 2026-03-31");
  });

  it("includes labels filter", () => {
    const filters = makeFilters({ labels: ["UI", "Performance"] });
    expect(buildFilterDescription(filters)).toContain("Labels: UI, Performance");
  });

  it("includes search filter", () => {
    const filters = makeFilters({ search: "crash" });
    expect(buildFilterDescription(filters)).toContain("Search: 'crash'");
  });

  it("combines multiple filters with pipe separator", () => {
    const filters = makeFilters({
      statuses: ["NEW"],
      types: ["BUG"],
      search: "error",
    });
    const result = buildFilterDescription(filters);
    expect(result).toContain("Status:");
    expect(result).toContain("Type:");
    expect(result).toContain("Search:");
    expect(result).toContain(" | ");
  });
});
