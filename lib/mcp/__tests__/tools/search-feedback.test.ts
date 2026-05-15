import { beforeEach, describe, expect, it, vi } from "vitest";

type StoredFeedback = {
  id: string;
  title: string;
  description: string;
  type: "BUG" | "FEATURE" | "IMPROVEMENT" | "SUCCESS" | "OTHER";
  status:
    | "NEW"
    | "UNDER_REVIEW"
    | "PLANNED"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "DECLINED"
    | "FIXED"
    | "SHIPPED"
    | "NOT_A_BUG";
  voteScore: number;
  createdAt: Date;
  updatedAt: Date;
  platform: { slug: string; name: string };
  author: { name: string | null; email?: string };
  feedbackLabels: Array<{ label: { name: string } }>;
  comments: Array<{ createdAt: Date }>;
  votes: Array<{ createdAt: Date }>;
};

type FindManyArgs = {
  where?: Record<string, unknown>;
  include?: unknown;
  orderBy?:
    | Record<string, "asc" | "desc">
    | Array<Record<string, "asc" | "desc">>;
  take?: number;
  skip?: number;
};

const feedbackStore: StoredFeedback[] = [];

const matchString = (
  field: string | undefined,
  needle: string,
): boolean =>
  typeof field === "string" &&
  field.toLowerCase().includes(needle.toLowerCase());

const evalAndOr = (
  row: StoredFeedback,
  clause: Record<string, unknown>,
): boolean => {
  for (const [key, value] of Object.entries(clause)) {
    if (key === "AND" && Array.isArray(value)) {
      if (!value.every((c) => evalAndOr(row, c as Record<string, unknown>))) {
        return false;
      }
      continue;
    }
    if (key === "OR" && Array.isArray(value)) {
      if (!value.some((c) => evalAndOr(row, c as Record<string, unknown>))) {
        return false;
      }
      continue;
    }
    if (key === "platform" && typeof value === "object" && value !== null) {
      const slug = (value as { slug?: string }).slug;
      if (slug !== undefined && row.platform.slug !== slug) return false;
      continue;
    }
    if (key === "type" && typeof value === "string") {
      if (row.type !== value) return false;
      continue;
    }
    if (key === "status" && typeof value === "string") {
      if (row.status !== value) return false;
      continue;
    }
    if (key === "title" && typeof value === "object" && value !== null) {
      const contains = (value as { contains?: string }).contains;
      if (contains !== undefined && !matchString(row.title, contains))
        return false;
      continue;
    }
    if (key === "description" && typeof value === "object" && value !== null) {
      const contains = (value as { contains?: string }).contains;
      if (contains !== undefined && !matchString(row.description, contains))
        return false;
      continue;
    }
    if (key === "updatedAt" && typeof value === "object" && value !== null) {
      const gte = (value as { gte?: Date }).gte;
      if (gte !== undefined && row.updatedAt < gte) return false;
      continue;
    }
    if (key === "voteScore" && typeof value === "object" && value !== null) {
      const gte = (value as { gte?: number }).gte;
      if (gte !== undefined && row.voteScore < gte) return false;
      continue;
    }
    if (key === "comments" && typeof value === "object" && value !== null) {
      const some = (value as { some?: { createdAt?: { gte?: Date } } }).some;
      if (some?.createdAt?.gte !== undefined) {
        const gte = some.createdAt.gte;
        if (!row.comments.some((c) => c.createdAt >= gte)) return false;
      }
      continue;
    }
    if (key === "votes" && typeof value === "object" && value !== null) {
      const some = (value as { some?: { createdAt?: { gte?: Date } } }).some;
      if (some?.createdAt?.gte !== undefined) {
        const gte = some.createdAt.gte;
        if (!row.votes.some((v) => v.createdAt >= gte)) return false;
      }
      continue;
    }
  }
  return true;
};

const applyOrder = (
  rows: StoredFeedback[],
  orderBy: FindManyArgs["orderBy"],
): StoredFeedback[] => {
  const directives: Array<Record<string, "asc" | "desc">> = Array.isArray(
    orderBy,
  )
    ? orderBy
    : orderBy
      ? [orderBy]
      : [];

  return [...rows].sort((a, b) => {
    for (const dir of directives) {
      const [field, direction] = Object.entries(dir)[0] as [
        keyof StoredFeedback,
        "asc" | "desc",
      ];
      const av = a[field] as unknown;
      const bv = b[field] as unknown;
      let cmp = 0;
      if (av instanceof Date && bv instanceof Date) {
        cmp = av.getTime() - bv.getTime();
      } else if (typeof av === "number" && typeof bv === "number") {
        cmp = av - bv;
      } else if (typeof av === "string" && typeof bv === "string") {
        cmp = av.localeCompare(bv);
      }
      if (cmp !== 0) return direction === "desc" ? -cmp : cmp;
    }
    return 0;
  });
};

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findMany: vi.fn(async (args: FindManyArgs) => {
        let rows = feedbackStore.filter((r) =>
          evalAndOr(r, (args.where ?? {}) as Record<string, unknown>),
        );
        rows = applyOrder(rows, args.orderBy);
        if (args.skip) rows = rows.slice(args.skip);
        if (args.take !== undefined) rows = rows.slice(0, args.take);
        return rows;
      }),
      count: vi.fn(async (args: { where?: Record<string, unknown> }) => {
        return feedbackStore.filter((r) =>
          evalAndOr(r, (args.where ?? {}) as Record<string, unknown>),
        ).length;
      }),
    },
  },
}));

import { handler, inputSchema } from "@/lib/mcp/tools/search-feedback";

const baseUrl = "https://pulse.example.com";
const ctx = { userId: "user-1", baseUrl };

const dt = (iso: string): Date => new Date(iso);

const seedFeedback = (overrides: Partial<StoredFeedback> = {}): StoredFeedback => ({
  id: overrides.id ?? `fbk_${feedbackStore.length + 1}`,
  title: overrides.title ?? "Untitled feedback",
  description: overrides.description ?? "Some description.",
  type: overrides.type ?? "OTHER",
  status: overrides.status ?? "NEW",
  voteScore: overrides.voteScore ?? 0,
  createdAt: overrides.createdAt ?? dt("2026-05-01T10:00:00Z"),
  updatedAt: overrides.updatedAt ?? dt("2026-05-10T10:00:00Z"),
  platform: overrides.platform ?? { slug: "origination", name: "Origination" },
  author: overrides.author ?? { name: "Marcus T." },
  feedbackLabels: overrides.feedbackLabels ?? [],
  comments: overrides.comments ?? [],
  votes: overrides.votes ?? [],
});

const seed = (rows: Array<Partial<StoredFeedback>>): StoredFeedback[] => {
  feedbackStore.length = 0;
  const built = rows.map((r) => seedFeedback(r));
  feedbackStore.push(...built);
  return built;
};

const parse = (raw: Record<string, unknown>) => inputSchema.parse(raw);

beforeEach(() => {
  feedbackStore.length = 0;
});

describe("feedback_center_search_feedback — handler", () => {
  it("returns shape { content, structuredContent.items/total/hasMore }", async () => {
    seed([
      { id: "a", title: "First", platform: { slug: "p1", name: "P1" } },
      { id: "b", title: "Second", platform: { slug: "p1", name: "P1" } },
    ]);

    const out = await handler(parse({}), ctx);

    expect(out.content).toHaveLength(1);
    expect(out.content[0]?.type).toBe("text");
    expect(typeof out.content[0]?.text).toBe("string");
    expect(out.structuredContent.items).toHaveLength(2);
    expect(out.structuredContent.total).toBe(2);
    expect(out.structuredContent.hasMore).toBe(false);
  });

  it("filters by platform: only matching slug returned", async () => {
    seed([
      { id: "x", platform: { slug: "origination", name: "Origination" } },
      { id: "y", platform: { slug: "risk-calc", name: "Risk Calc" } },
      { id: "z", platform: { slug: "origination", name: "Origination" } },
    ]);

    const out = await handler(parse({ platform: "origination" }), ctx);

    expect(out.structuredContent.items).toHaveLength(2);
    expect(
      out.structuredContent.items.every((i) => i.platformSlug === "origination"),
    ).toBe(true);
    expect(out.structuredContent.total).toBe(2);
  });

  it("filters by status", async () => {
    seed([
      { id: "p", status: "PLANNED" },
      { id: "q", status: "NEW" },
      { id: "r", status: "PLANNED" },
    ]);

    const out = await handler(parse({ status: "PLANNED" }), ctx);

    expect(out.structuredContent.items).toHaveLength(2);
    expect(
      out.structuredContent.items.every((i) => i.status === "PLANNED"),
    ).toBe(true);
  });

  it("filters by type", async () => {
    seed([
      { id: "1", type: "BUG" },
      { id: "2", type: "FEATURE" },
      { id: "3", type: "BUG" },
    ]);

    const out = await handler(parse({ type: "BUG" }), ctx);

    expect(out.structuredContent.items).toHaveLength(2);
    expect(
      out.structuredContent.items.every((i) => i.type === "BUG"),
    ).toBe(true);
  });

  it("filters by search across title and description (case-insensitive)", async () => {
    seed([
      { id: "1", title: "Login fails on Safari", description: "..." },
      { id: "2", title: "Dark mode polish", description: "Affects login flow" },
      { id: "3", title: "Misc", description: "unrelated" },
    ]);

    const out = await handler(parse({ search: "login" }), ctx);

    const ids = out.structuredContent.items.map((i) => i.id).sort();
    expect(ids).toEqual(["1", "2"]);
  });

  it("filters by since: matches updatedAt OR comment OR vote within window", async () => {
    const since = "2026-05-15T00:00:00Z";
    seed([
      {
        id: "old",
        updatedAt: dt("2026-04-01T00:00:00Z"),
        comments: [],
        votes: [],
      },
      {
        id: "comment-recent",
        updatedAt: dt("2026-04-01T00:00:00Z"),
        comments: [{ createdAt: dt("2026-05-16T00:00:00Z") }],
        votes: [],
      },
      {
        id: "vote-recent",
        updatedAt: dt("2026-04-01T00:00:00Z"),
        comments: [],
        votes: [{ createdAt: dt("2026-05-17T00:00:00Z") }],
      },
      {
        id: "updated-recent",
        updatedAt: dt("2026-05-20T00:00:00Z"),
        comments: [],
        votes: [],
      },
    ]);

    const out = await handler(parse({ since }), ctx);
    const ids = out.structuredContent.items.map((i) => i.id).sort();
    expect(ids).toEqual(["comment-recent", "updated-recent", "vote-recent"]);
  });

  it("voteMin filters out items below threshold", async () => {
    seed([
      { id: "a", voteScore: 0 },
      { id: "b", voteScore: 5 },
      { id: "c", voteScore: 10 },
      { id: "d", voteScore: 25 },
    ]);

    const out = await handler(parse({ voteMin: 10 }), ctx);
    const ids = out.structuredContent.items.map((i) => i.id).sort();
    expect(ids).toEqual(["c", "d"]);
  });

  it("voteMin composes with platform/status filters", async () => {
    seed([
      { id: "match", platform: { slug: "p", name: "P" }, status: "PLANNED", voteScore: 20 },
      { id: "wrong-platform", platform: { slug: "q", name: "Q" }, status: "PLANNED", voteScore: 20 },
      { id: "wrong-status", platform: { slug: "p", name: "P" }, status: "NEW", voteScore: 20 },
      { id: "low-votes", platform: { slug: "p", name: "P" }, status: "PLANNED", voteScore: 5 },
    ]);

    const out = await handler(
      parse({ platform: "p", status: "PLANNED", voteMin: 10 }),
      ctx,
    );
    expect(out.structuredContent.items.map((i) => i.id)).toEqual(["match"]);
  });

  it("sort=votes orders by voteScore desc", async () => {
    seed([
      {
        id: "a",
        voteScore: 5,
        createdAt: dt("2026-05-10T00:00:00Z"),
        updatedAt: dt("2026-05-10T00:00:00Z"),
      },
      {
        id: "b",
        voteScore: 50,
        createdAt: dt("2026-05-01T00:00:00Z"),
        updatedAt: dt("2026-05-01T00:00:00Z"),
      },
      {
        id: "c",
        voteScore: 20,
        createdAt: dt("2026-05-12T00:00:00Z"),
        updatedAt: dt("2026-05-12T00:00:00Z"),
      },
    ]);

    const out = await handler(parse({ sort: "votes" }), ctx);
    expect(out.structuredContent.items.map((i) => i.id)).toEqual(["b", "c", "a"]);
  });

  it("sort=newest orders by createdAt desc", async () => {
    seed([
      { id: "old", createdAt: dt("2026-01-01T00:00:00Z") },
      { id: "new", createdAt: dt("2026-06-01T00:00:00Z") },
      { id: "mid", createdAt: dt("2026-03-01T00:00:00Z") },
    ]);

    const out = await handler(parse({ sort: "newest" }), ctx);
    expect(out.structuredContent.items.map((i) => i.id)).toEqual([
      "new",
      "mid",
      "old",
    ]);
  });

  it("sort=lastActivity orders by updatedAt desc (default)", async () => {
    seed([
      { id: "stale", updatedAt: dt("2026-01-01T00:00:00Z") },
      { id: "fresh", updatedAt: dt("2026-06-01T00:00:00Z") },
      { id: "mid", updatedAt: dt("2026-03-01T00:00:00Z") },
    ]);

    const out = await handler(parse({}), ctx);
    expect(out.structuredContent.items.map((i) => i.id)).toEqual([
      "fresh",
      "mid",
      "stale",
    ]);
  });

  it("limit + offset produces non-overlapping pages and correct hasMore", async () => {
    seed(
      Array.from({ length: 7 }, (_, i) => ({
        id: `f-${i + 1}`,
        updatedAt: dt(`2026-05-${10 + i}T00:00:00Z`),
      })),
    );

    const page1 = await handler(parse({ limit: 3, offset: 0 }), ctx);
    const page2 = await handler(parse({ limit: 3, offset: 3 }), ctx);
    const page3 = await handler(parse({ limit: 3, offset: 6 }), ctx);

    expect(page1.structuredContent.items).toHaveLength(3);
    expect(page2.structuredContent.items).toHaveLength(3);
    expect(page3.structuredContent.items).toHaveLength(1);

    expect(page1.structuredContent.hasMore).toBe(true);
    expect(page2.structuredContent.hasMore).toBe(true);
    expect(page3.structuredContent.hasMore).toBe(false);

    const allIds = [
      ...page1.structuredContent.items,
      ...page2.structuredContent.items,
      ...page3.structuredContent.items,
    ].map((i) => i.id);
    expect(new Set(allIds).size).toBe(7);

    expect(page1.structuredContent.total).toBe(7);
    expect(page2.structuredContent.total).toBe(7);
    expect(page3.structuredContent.total).toBe(7);
  });

  it("hasMore is false when items fit in one page", async () => {
    seed([{ id: "only" }]);
    const out = await handler(parse({ limit: 10 }), ctx);
    expect(out.structuredContent.hasMore).toBe(false);
    expect(out.structuredContent.total).toBe(1);
  });

  it("returns the empty-state message when no items match", async () => {
    seed([{ id: "a", platform: { slug: "p1", name: "P1" } }]);
    const out = await handler(parse({ platform: "does-not-exist" }), ctx);
    expect(out.structuredContent.items).toEqual([]);
    expect(out.structuredContent.total).toBe(0);
    expect(out.structuredContent.hasMore).toBe(false);
    expect(out.content[0]?.text).toMatch(/no matching feedback/i);
  });

  it("does NOT leak email or any PII in structuredContent items", async () => {
    seed([
      {
        id: "leak-test-1",
        title: "Email-like phrase: contact us",
        description: "Send to support",
        author: {
          name: "Priya S.",
          email: "priya@example.com",
        },
      },
      {
        id: "leak-test-2",
        title: "Another item",
        description: "ok",
        author: {
          name: "Marcus T.",
          email: "marcus@internal.example.com",
        },
      },
    ]);

    const out = await handler(parse({}), ctx);

    expect(JSON.stringify(out.structuredContent.items)).not.toMatch(
      /@[a-z0-9.-]+\.[a-z]+/i,
    );
    expect(JSON.stringify(out.structuredContent.items)).not.toMatch(
      /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+/,
    );

    for (const item of out.structuredContent.items) {
      expect(item).not.toHaveProperty("email");
      expect(item).not.toHaveProperty("authorEmail");
      expect(Object.keys(item)).toEqual(
        expect.arrayContaining([
          "id",
          "title",
          "description",
          "type",
          "status",
          "voteScore",
          "platformSlug",
          "platformName",
          "authorName",
          "labels",
          "commentCount",
          "createdAt",
          "updatedAt",
          "lastActivityAt",
        ]),
      );
    }
  });

  it("hides platform column in Markdown when filtering by platform (showPlatform=false)", async () => {
    seed(
      Array.from({ length: 6 }, (_, i) => ({
        id: `p-${i}`,
        title: `Item ${i}`,
        platform: { slug: "origination", name: "Origination" },
      })),
    );

    const out = await handler(parse({ platform: "origination" }), ctx);
    const text = out.content[0]?.text ?? "";
    expect(text).toContain("Title");
    expect(text).not.toContain("| Platform |");
  });

  it("includes platform column when no platform filter (showPlatform=true)", async () => {
    seed(
      Array.from({ length: 6 }, (_, i) => ({
        id: `m-${i}`,
        title: `Item ${i}`,
        platform: { slug: "origination", name: "Origination" },
      })),
    );

    const out = await handler(parse({}), ctx);
    const text = out.content[0]?.text ?? "";
    expect(text).toContain("Platform");
  });

  it("maps labels via feedbackLabels include", async () => {
    seed([
      {
        id: "lbl-1",
        feedbackLabels: [
          { label: { name: "P1" } },
          { label: { name: "regression" } },
        ],
      },
    ]);

    const out = await handler(parse({}), ctx);
    expect(out.structuredContent.items[0]?.labels).toEqual(["P1", "regression"]);
  });

  it("commentCount reflects related comments length", async () => {
    seed([
      {
        id: "cc",
        comments: [
          { createdAt: dt("2026-05-01T00:00:00Z") },
          { createdAt: dt("2026-05-02T00:00:00Z") },
          { createdAt: dt("2026-05-03T00:00:00Z") },
        ],
      },
    ]);

    const out = await handler(parse({}), ctx);
    expect(out.structuredContent.items[0]?.commentCount).toBe(3);
  });
});

describe("feedback_center_search_feedback — input schema", () => {
  it("rejects limit > 50", () => {
    expect(() => parse({ limit: 51 })).toThrow();
    expect(() => parse({ limit: 99999 })).toThrow();
  });

  it("rejects limit < 1", () => {
    expect(() => parse({ limit: 0 })).toThrow();
  });

  it("rejects offset < 0", () => {
    expect(() => parse({ offset: -1 })).toThrow();
  });

  it("rejects search shorter than 2 chars", () => {
    expect(() => parse({ search: "a" })).toThrow();
  });

  it("rejects search longer than 200 chars", () => {
    expect(() => parse({ search: "x".repeat(201) })).toThrow();
  });

  it("rejects malformed since (non-ISO)", () => {
    expect(() => parse({ since: "yesterday" })).toThrow();
  });

  it("rejects voteMin < 0", () => {
    expect(() => parse({ voteMin: -1 })).toThrow();
  });

  it("rejects unknown sort value", () => {
    expect(() => parse({ sort: "stars" })).toThrow();
  });

  it("rejects unknown type value", () => {
    expect(() => parse({ type: "EPIC" })).toThrow();
  });

  it("rejects unknown status value", () => {
    expect(() => parse({ status: "DONE" })).toThrow();
  });

  it("applies default limit=10, offset=0, sort=lastActivity when omitted", () => {
    const parsed = parse({});
    expect(parsed.limit).toBe(10);
    expect(parsed.offset).toBe(0);
    expect(parsed.sort).toBe("lastActivity");
  });

  it("accepts all 9 valid statuses", () => {
    for (const status of [
      "NEW",
      "UNDER_REVIEW",
      "PLANNED",
      "IN_PROGRESS",
      "COMPLETED",
      "DECLINED",
      "FIXED",
      "SHIPPED",
      "NOT_A_BUG",
    ]) {
      expect(() => parse({ status })).not.toThrow();
    }
  });

  it("accepts all 5 valid types", () => {
    for (const type of ["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"]) {
      expect(() => parse({ type })).not.toThrow();
    }
  });
});
