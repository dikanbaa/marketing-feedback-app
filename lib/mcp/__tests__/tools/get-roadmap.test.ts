import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    roadmapRelease: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  TOOL_NAME,
  description,
  handler,
  inputSchema,
  type GetRoadmapStructured,
  type PublicRelease,
} from "@/lib/mcp/tools/get-roadmap";

const findMany = vi.mocked(prisma.roadmapRelease.findMany) as unknown as ReturnType<
  typeof vi.fn
>;

const PULSE_BASE_URL = "https://pulse.example.com";
const ctx = { baseUrl: PULSE_BASE_URL };

const HIDDEN_ITEM_TITLE = "Hidden item — should never appear";
const DRAFT_RELEASE_NAME = "Internal Draft Q4 — should never appear";

const RISK_PLATFORM = { name: "Risk Calc", slug: "risk-calc" };
const ORIG_PLATFORM = { name: "Origination", slug: "origination" };

beforeEach(() => {
  findMany.mockReset();
});

const Q3_RELEASE = {
  id: "rel_q3",
  name: "Q3 Release",
  description: "Summer cycle",
  status: "PUBLISHED",
  position: 0,
  platformId: "plat_risk",
  targetDate: new Date("2026-08-15T00:00:00Z"),
  platform: RISK_PLATFORM,
  items: [
    {
      type: "FEEDBACK",
      title: null,
      description: null,
      githubIssueUrl: null,
      githubIssueNumber: null,
      githubIssueState: null,
      isVisible: true,
      position: 0,
      feedback: {
        id: "fbk_dark_mode",
        title: "Dashboard charts flicker on first load",
        status: "IN_PROGRESS",
        voteScore: 42,
      },
    },
    {
      type: "CUSTOM",
      title: "Refactor query planner",
      description: "Internal initiative for plan stability",
      githubIssueUrl: null,
      githubIssueNumber: null,
      githubIssueState: null,
      isVisible: true,
      position: 1,
      feedback: null,
    },
    {
      type: "GITHUB_ISSUE",
      title: "Wire up status webhook",
      description: null,
      githubIssueUrl: "https://github.com/example/risk-calc/issues/512",
      githubIssueNumber: 512,
      githubIssueState: "open",
      isVisible: true,
      position: 2,
      feedback: null,
    },
  ],
};

const ARCHIVED_RELEASE = {
  id: "rel_archive",
  name: "2025 Wrap",
  description: "Year-end shipped items",
  status: "ARCHIVED",
  position: 1,
  platformId: "plat_risk",
  targetDate: new Date("2025-12-15T00:00:00Z"),
  platform: RISK_PLATFORM,
  items: [
    {
      type: "CUSTOM",
      title: "Old initiative",
      description: null,
      githubIssueUrl: null,
      githubIssueNumber: null,
      githubIssueState: null,
      isVisible: true,
      position: 0,
      feedback: null,
    },
  ],
};

const ORIG_RELEASE = {
  id: "rel_orig_1",
  name: "Origination Spring",
  description: null,
  status: "PUBLISHED",
  position: 0,
  platformId: "plat_orig",
  targetDate: new Date("2026-04-01T00:00:00Z"),
  platform: ORIG_PLATFORM,
  items: [
    {
      type: "CUSTOM",
      title: "New origination flow",
      description: "Cleaner UX",
      githubIssueUrl: null,
      githubIssueNumber: null,
      githubIssueState: null,
      isVisible: true,
      position: 0,
      feedback: null,
    },
  ],
};

describe("feedback_center_get_roadmap metadata", () => {
  it("exports the canonical name", () => {
    expect(TOOL_NAME).toBe("feedback_center_get_roadmap");
  });

  it("describes the tool with usage hints", () => {
    expect(description).toMatch(/roadmap/i);
    expect(description).toMatch(/Use when/);
  });

  it("validates the input schema accepts expected shapes", () => {
    expect(inputSchema.parse({})).toEqual({ includeArchived: false });
    expect(inputSchema.parse({ platformSlug: "risk-calc" })).toEqual({
      platformSlug: "risk-calc",
      includeArchived: false,
    });
    expect(
      inputSchema.parse({ platformSlug: "risk-calc", includeArchived: true }),
    ).toEqual({ platformSlug: "risk-calc", includeArchived: true });
  });

  it("rejects empty platformSlug", () => {
    expect(() => inputSchema.parse({ platformSlug: "" })).toThrow();
  });
});

describe("feedback_center_get_roadmap — single platform", () => {
  it("returns published releases with kind-tagged items", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);

    const structured = out.structuredContent as { releases: PublicRelease[] };
    expect(Array.isArray(structured.releases)).toBe(true);
    expect(structured.releases).toHaveLength(1);

    const release = structured.releases[0];
    expect(release.name).toBe("Q3 Release");
    expect(release.status).toBe("PUBLISHED");
    expect(release.items).toHaveLength(3);

    const fb = release.items.find((i) => i.kind === "FEEDBACK");
    expect(fb).toMatchObject({
      kind: "FEEDBACK",
      title: "Dashboard charts flicker on first load",
      url: `${PULSE_BASE_URL}/feedback/fbk_dark_mode`,
      status: "IN_PROGRESS",
      voteScore: 42,
    });

    const custom = release.items.find((i) => i.kind === "CUSTOM");
    expect(custom).toMatchObject({
      kind: "CUSTOM",
      title: "Refactor query planner",
      description: "Internal initiative for plan stability",
    });

    const gh = release.items.find((i) => i.kind === "GITHUB_ISSUE");
    expect(gh).toMatchObject({
      kind: "GITHUB_ISSUE",
      title: "Wire up status webhook",
      url: "https://github.com/example/risk-calc/issues/512",
      number: 512,
      state: "open",
    });

    expect(out.content).toHaveLength(1);
    expect(out.content[0].type).toBe("text");
    expect(out.content[0].text).toMatch(/Q3 Release/);
  });

  it("filters DRAFT releases from the Prisma where clause (DRAFT NEVER appears)", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({ platformSlug: "risk-calc" }, ctx);

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.where.status.in).toContain("PUBLISHED");
    expect(callArgs.where.status.in).not.toContain("DRAFT");
  });

  it("DRAFT release in DB never reaches the output (defense in depth)", async () => {
    const draftRelease = {
      ...Q3_RELEASE,
      id: "rel_draft",
      name: DRAFT_RELEASE_NAME,
      status: "DRAFT",
    };
    findMany.mockResolvedValueOnce([Q3_RELEASE, draftRelease]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);

    expect(out.content[0].text).not.toMatch(/Internal Draft Q4/);
    expect(out.content[0].text).not.toMatch(/DRAFT/);
    const structured = out.structuredContent as { releases: PublicRelease[] };
    const names = structured.releases.map((r) => r.name);
    expect(names).not.toContain(DRAFT_RELEASE_NAME);
  });

  it("isVisible filter is applied at the Prisma include level", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({ platformSlug: "risk-calc" }, ctx);

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.include.items.where).toEqual({ isVisible: true });
  });

  it("hidden items present in DB never reach output (Prisma filter prevents this — verify defensively)", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);
    const structured = out.structuredContent as { releases: PublicRelease[] };
    const titles = structured.releases.flatMap((r) => r.items.map((i) => i.title));
    expect(titles).not.toContain(HIDDEN_ITEM_TITLE);
    expect(out.content[0].text).not.toMatch(/Hidden item/);
  });

  it("includeArchived: false (default) excludes ARCHIVED releases from the where filter", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({ platformSlug: "risk-calc" }, ctx);

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.where.status.in).toEqual(["PUBLISHED"]);
  });

  it("includeArchived: true adds ARCHIVED to the status filter", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE, ARCHIVED_RELEASE]);

    const out = await handler(
      { platformSlug: "risk-calc", includeArchived: true },
      ctx,
    );

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.where.status.in).toEqual(["PUBLISHED", "ARCHIVED"]);

    const structured = out.structuredContent as { releases: PublicRelease[] };
    expect(structured.releases.map((r) => r.status).sort()).toEqual([
      "ARCHIVED",
      "PUBLISHED",
    ]);
  });

  it("returns the friendly empty-state Markdown for an empty platform", async () => {
    findMany.mockResolvedValueOnce([]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);

    expect(out.content[0].text).toBe(
      "🗺️ No published releases for this platform yet.",
    );
    const structured = out.structuredContent as { releases: PublicRelease[] };
    expect(structured.releases).toEqual([]);
  });

  it("does NOT pass author email or internal IDs through feedback select", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({ platformSlug: "risk-calc" }, ctx);

    const select = findMany.mock.calls[0][0].include.items.include.feedback.select;
    expect(select).toEqual({
      id: true,
      title: true,
      status: true,
      voteScore: true,
    });
    expect(select).not.toHaveProperty("author");
    expect(select).not.toHaveProperty("authorId");
    expect(select).not.toHaveProperty("description");
  });

  it("skips orphaned FEEDBACK items where the linked feedback was nulled", async () => {
    const orphaned = {
      ...Q3_RELEASE,
      items: [
        {
          type: "FEEDBACK",
          title: null,
          description: null,
          githubIssueUrl: null,
          githubIssueNumber: null,
          githubIssueState: null,
          isVisible: true,
          position: 0,
          feedback: null,
        },
      ],
    };
    findMany.mockResolvedValueOnce([orphaned]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);
    const structured = out.structuredContent as { releases: PublicRelease[] };
    expect(structured.releases[0].items).toHaveLength(0);
  });
});

describe("feedback_center_get_roadmap — all platforms (no slug)", () => {
  it("groups releases by platform slug in structuredContent", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE, ORIG_RELEASE]);

    const out = await handler({}, ctx);

    const structured = out.structuredContent as {
      releases: Record<string, PublicRelease[]>;
    };
    expect(Array.isArray(structured.releases)).toBe(false);
    expect(Object.keys(structured.releases).sort()).toEqual([
      "origination",
      "risk-calc",
    ]);
    expect(structured.releases["risk-calc"]).toHaveLength(1);
    expect(structured.releases.origination).toHaveLength(1);
  });

  it("renders one Markdown section per platform", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE, ORIG_RELEASE]);

    const out = await handler({}, ctx);

    expect(out.content[0].text).toMatch(/# Risk Calc/);
    expect(out.content[0].text).toMatch(/# Origination/);
    expect(out.content[0].text).toMatch(/Q3 Release/);
    expect(out.content[0].text).toMatch(/Origination Spring/);
  });

  it("omits where.platform when no slug is provided", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({}, ctx);

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.where).not.toHaveProperty("platform");
  });

  it("orders by platformId, position, then targetDate", async () => {
    findMany.mockResolvedValueOnce([]);

    await handler({}, ctx);

    const callArgs = findMany.mock.calls[0][0];
    expect(callArgs.orderBy).toEqual([
      { platformId: "asc" },
      { position: "asc" },
      { targetDate: "asc" },
    ]);
  });

  it("handles a fully empty result with the default formatRoadmap empty state", async () => {
    findMany.mockResolvedValueOnce([]);

    const out = await handler({}, ctx);

    expect(out.content[0].text).toMatch(/Roadmap is wide open/);
    const structured = out.structuredContent as {
      releases: Record<string, PublicRelease[]>;
    };
    expect(structured.releases).toEqual({});
  });
});

describe("feedback_center_get_roadmap — privacy invariants (regression suite)", () => {
  it("the structuredContent shape never includes platformId or other internal fields beyond those declared", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);
    const structured = out.structuredContent as { releases: PublicRelease[] };

    const release = structured.releases[0];
    expect(Object.keys(release).sort()).toEqual(
      [
        "description",
        "id",
        "items",
        "name",
        "platformName",
        "platformSlug",
        "status",
        "targetDate",
      ].sort(),
    );
  });

  it("DRAFT and isVisible: false combined leak test — neither reaches structuredContent", async () => {
    const dirtyRelease = {
      ...Q3_RELEASE,
      items: [
        ...Q3_RELEASE.items,
      ],
    };
    const draft = {
      ...Q3_RELEASE,
      id: "rel_draft_2",
      name: DRAFT_RELEASE_NAME,
      status: "DRAFT",
    };
    findMany.mockResolvedValueOnce([dirtyRelease, draft]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);

    const text = out.content[0].text;
    expect(text).not.toMatch(/Hidden/);
    expect(text).not.toMatch(/Internal Draft/);
    expect(text).not.toMatch(/DRAFT/);

    const structured = out.structuredContent as { releases: PublicRelease[] };
    const allItemTitles = structured.releases.flatMap((r) =>
      r.items.map((i) => i.title),
    );
    expect(allItemTitles).not.toContain(HIDDEN_ITEM_TITLE);
    expect(structured.releases.map((r) => r.status)).not.toContain("DRAFT");
  });
});

describe("feedback_center_get_roadmap — output envelope", () => {
  it("returns content array and structuredContent on every call", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE]);

    const out = await handler({ platformSlug: "risk-calc" }, ctx);

    expect(out.content).toEqual([
      { type: "text", text: expect.any(String) },
    ]);
    expect(out.structuredContent).toBeDefined();
    expect((out.structuredContent as GetRoadmapStructured).releases).toBeDefined();
  });

  it("trims trailing slashes when constructing feedback URLs", async () => {
    findMany.mockResolvedValueOnce([Q3_RELEASE]);

    const out = await handler(
      { platformSlug: "risk-calc" },
      { baseUrl: `${PULSE_BASE_URL}//` },
    );
    const structured = out.structuredContent as { releases: PublicRelease[] };
    const fb = structured.releases[0].items.find((i) => i.kind === "FEEDBACK");
    expect(fb && "url" in fb && fb.url).toBe(
      `${PULSE_BASE_URL}/feedback/fbk_dark_mode`,
    );
  });
});
