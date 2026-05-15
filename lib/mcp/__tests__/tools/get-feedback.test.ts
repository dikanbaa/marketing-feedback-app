import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { McpToolError } from "@/lib/mcp/errors";
import {
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/get-feedback";
import { FIXTURE_NOW } from "../fixtures";

const findUnique = vi.mocked(prisma.feedback.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;

const PULSE_BASE_URL = "https://pulse.example.com";

const ctx = { baseUrl: PULSE_BASE_URL };

const VALID_ID = "fbk_a1b2c3";

const sampleRow = {
  id: VALID_ID,
  title: "Dashboard charts flicker on first load in dark mode",
  description:
    "Chart panels flash white for ~200ms before settling.\nReproducible on Chrome 124+.",
  type: "BUG",
  status: "IN_PROGRESS",
  voteScore: 42,
  duplicateOfId: null as string | null,
  createdAt: new Date("2026-05-13T12:00:00Z"),
  updatedAt: new Date("2026-05-15T11:59:50Z"),
  platform: { slug: "risk-calc", name: "Risk Calc" },
  author: { name: "Priya S." },
  feedbackLabels: [
    { label: { name: "dark-mode" } },
    { label: { name: "regression" } },
    { label: { name: "P1" } },
  ],
  comments: [
    {
      id: "cmt_011",
      content: "Triaged. Targeting next sprint — owner assigned.",
      isOfficial: true,
      createdAt: new Date("2026-03-12T10:00:00Z"),
      user: { name: "Owen R." },
    },
    {
      id: "cmt_010",
      content: "Initial repro: open dashboard, refresh once, console throws.",
      isOfficial: false,
      createdAt: new Date("2026-05-13T12:00:00Z"),
      user: { name: "Priya S." },
    },
    {
      id: "cmt_014",
      content: "Patch staged in release/2026.05 — review pending.",
      isOfficial: true,
      createdAt: new Date("2026-05-15T11:59:50Z"),
      user: { name: "Owen R." },
    },
  ],
  _count: { comments: 3, votes: 47 },
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXTURE_NOW);
  findUnique.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("feedback_center_get_feedback metadata", () => {
  it("exports the canonical name", () => {
    expect(name).toBe("feedback_center_get_feedback");
  });

  it("describes when to use the tool and references search", () => {
    expect(description.length).toBeGreaterThan(40);
    expect(description).toMatch(/feedback_center_search_feedback/);
  });

  it("validates the feedbackId input", () => {
    expect(inputSchema.safeParse({ feedbackId: VALID_ID }).success).toBe(true);
    expect(inputSchema.safeParse({}).success).toBe(false);
    expect(inputSchema.safeParse({ feedbackId: "" }).success).toBe(false);
  });
});

describe("feedback_center_get_feedback handler", () => {
  it("returns full ExternalFeedbackDetail for an existing item", async () => {
    findUnique.mockResolvedValue(sampleRow);

    const result = await handler({ feedbackId: VALID_ID }, ctx);

    expect(findUnique).toHaveBeenCalledTimes(1);
    const call = findUnique.mock.calls[0]?.[0] as { where: { id: string } };
    expect(call.where.id).toBe(VALID_ID);

    expect(result.structuredContent).toMatchObject({
      id: VALID_ID,
      title: sampleRow.title,
      description: sampleRow.description,
      type: "BUG",
      status: "IN_PROGRESS",
      voteScore: 42,
      voteCount: 47,
      commentCount: 3,
      duplicateOfId: null,
      platformSlug: "risk-calc",
      platformName: "Risk Calc",
      authorName: "Priya S.",
      labels: ["dark-mode", "regression", "P1"],
    });
    expect(result.structuredContent.comments).toHaveLength(3);
    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toMatch(/Dashboard charts flicker/);
  });

  it("orders comments by createdAt ascending", async () => {
    findUnique.mockResolvedValue(sampleRow);

    const result = await handler({ feedbackId: VALID_ID }, ctx);
    const ids = result.structuredContent.comments.map((c) => c.id);
    expect(ids).toEqual(["cmt_011", "cmt_010", "cmt_014"]);

    const dates = result.structuredContent.comments.map((c) =>
      new Date(c.createdAt).getTime(),
    );
    const sorted = [...dates].sort((a, b) => a - b);
    expect(dates).toEqual(sorted);
  });

  it("requests Prisma to order comments asc and take 50", async () => {
    findUnique.mockResolvedValue(sampleRow);

    await handler({ feedbackId: VALID_ID }, ctx);
    const call = findUnique.mock.calls[0]?.[0] as {
      select: { comments: { orderBy: { createdAt: string }; take: number } };
    };
    expect(call.select.comments.orderBy.createdAt).toBe("asc");
    expect(call.select.comments.take).toBe(50);
  });

  it("throws McpToolError(not_found) with helpful next_action when missing", async () => {
    findUnique.mockResolvedValue(null);

    await expect(handler({ feedbackId: "nope" }, ctx)).rejects.toMatchObject({
      payload: {
        code: "not_found",
        next_action: expect.stringMatching(/feedback_center_search_feedback/),
      },
    });

    await expect(handler({ feedbackId: "nope" }, ctx)).rejects.toBeInstanceOf(
      McpToolError,
    );
  });

  it("does not include any email in returned content or structured output", async () => {
    findUnique.mockResolvedValue(sampleRow);

    const result = await handler({ feedbackId: VALID_ID }, ctx);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toMatch(/@/);
  });

  it("does not request user.email or author.email from Prisma", async () => {
    findUnique.mockResolvedValue(sampleRow);

    await handler({ feedbackId: VALID_ID }, ctx);
    const callArg = findUnique.mock.calls[0]?.[0];
    const json = JSON.stringify(callArg);
    expect(json).not.toMatch(/email/i);
  });

  it("falls back to 'Anonymous' when author or comment user name is null", async () => {
    findUnique.mockResolvedValue({
      ...sampleRow,
      author: { name: null },
      comments: [
        {
          ...sampleRow.comments[0],
          user: { name: null },
        },
      ],
      _count: { comments: 1, votes: 0 },
    });

    const result = await handler({ feedbackId: VALID_ID }, ctx);
    expect(result.structuredContent.authorName).toBe("Anonymous");
    expect(result.structuredContent.comments[0]?.authorName).toBe("Anonymous");
  });

  it("computes lastActivityAt as the max of updatedAt and latest comment", async () => {
    findUnique.mockResolvedValue({
      ...sampleRow,
      updatedAt: new Date("2026-04-01T00:00:00Z"),
      comments: [
        {
          id: "cmt_a",
          content: "old",
          isOfficial: false,
          createdAt: new Date("2026-03-01T00:00:00Z"),
          user: { name: "A" },
        },
        {
          id: "cmt_b",
          content: "newer than updatedAt",
          isOfficial: true,
          createdAt: new Date("2026-05-10T00:00:00Z"),
          user: { name: "B" },
        },
      ],
      _count: { comments: 2, votes: 0 },
    });

    const result = await handler({ feedbackId: VALID_ID }, ctx);
    expect(result.structuredContent.lastActivityAt).toBe(
      "2026-05-10T00:00:00.000Z",
    );
  });

  it("matches the formatted Markdown snapshot for the canonical fixture", async () => {
    findUnique.mockResolvedValue(sampleRow);

    const result = await handler({ feedbackId: VALID_ID }, ctx);
    expect(result.content[0].text).toMatchSnapshot();
  });
});
