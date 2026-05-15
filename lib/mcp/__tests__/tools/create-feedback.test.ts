import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("@/lib/feedback/create-core", () => {
  class CreateFeedbackCoreError extends Error {
    constructor(public readonly code: string) {
      super(code);
      this.name = "CreateFeedbackCoreError";
    }
  }
  return {
    createFeedbackCore: vi.fn(),
    CreateFeedbackCoreError,
  };
});

import {
  createFeedbackCore,
  CreateFeedbackCoreError,
} from "@/lib/feedback/create-core";
import { McpToolError } from "@/lib/mcp/errors";
import {
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/create-feedback";
import type { ExternalFeedbackItem } from "@/lib/external/types";

const mockedCore = vi.mocked(createFeedbackCore);

const ctx = {
  userId: "usr_alice",
  baseUrl: "https://pulse.example.com",
};

const sampleItem: ExternalFeedbackItem = {
  id: "fbk_new_001",
  title: "Dashboard charts flicker on first load",
  description: "Chart panels flash white for ~200ms before settling.",
  type: "BUG",
  status: "NEW",
  voteScore: 0,
  platformSlug: "risk-calc",
  platformName: "Risk Calc",
  authorName: "Alice",
  labels: [],
  commentCount: 0,
  createdAt: "2026-05-15T12:00:00Z",
  updatedAt: "2026-05-15T12:00:00Z",
  lastActivityAt: "2026-05-15T12:00:00Z",
};

const existingItem: ExternalFeedbackItem = {
  ...sampleItem,
  id: "fbk_existing_999",
  title: "Dashboard charts flash white on first paint",
  voteScore: 14,
  commentCount: 3,
};

beforeEach(() => {
  mockedCore.mockReset();
});

describe("feedback_center_create_feedback metadata", () => {
  it("exports the canonical name", () => {
    expect(name).toBe("feedback_center_create_feedback");
  });

  it("describes when to use the tool, mentions list_platforms, and explains forceCreate", () => {
    expect(description.length).toBeGreaterThan(60);
    expect(description).toMatch(/feedback_center_list_platforms/);
    expect(description).toMatch(/forceCreate/);
    expect(description.toLowerCase()).toMatch(/duplicate/);
  });

  it("validates the input schema", () => {
    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "BUG",
        title: "Login fails on Safari",
        description: "Cannot log in on Safari 17.x.",
      }).success,
    ).toBe(true);

    expect(inputSchema.safeParse({}).success).toBe(false);

    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "BUG",
        title: "ab",
        description: "still way too short",
      }).success,
    ).toBe(false);

    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "BUG",
        title: "Reasonable title",
        description: "short",
      }).success,
    ).toBe(false);

    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "NOT_A_REAL_TYPE",
        title: "Reasonable title",
        description: "Reasonable description over ten chars.",
      }).success,
    ).toBe(false);
  });

  it("rejects unknown fields (strict)", () => {
    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "BUG",
        title: "Reasonable title",
        description: "Reasonable description over ten chars.",
        userId: "usr_attacker",
      }).success,
    ).toBe(false);
  });

  it("forceCreate defaults to false", () => {
    const parsed = inputSchema.parse({
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Reasonable title",
      description: "Reasonable description over ten chars.",
    });
    expect(parsed.forceCreate).toBe(false);
  });

  it("accepts optional successSubtype and labels", () => {
    const parsed = inputSchema.parse({
      platformSlug: "risk-calc",
      type: "SUCCESS",
      title: "Saved 4 hours per week",
      description: "Automation cut my reporting overhead.",
      successSubtype: "TIME_SAVED",
      labels: ["automation", "win"],
    });
    expect(parsed.successSubtype).toBe("TIME_SAVED");
    expect(parsed.labels).toEqual(["automation", "win"]);
  });

  it("caps labels at 10", () => {
    const overTen = Array.from({ length: 11 }, (_, i) => `lbl-${i}`);
    expect(
      inputSchema.safeParse({
        platformSlug: "risk-calc",
        type: "BUG",
        title: "Reasonable title",
        description: "Reasonable description over ten chars.",
        labels: overTen,
      }).success,
    ).toBe(false);
  });
});

describe("feedback_center_create_feedback handler — happy path", () => {
  it("returns kind=created with the feedback projection on success", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: sampleItem,
      gamification: { pointsDelta: 5, isSuccess: false },
      droppedLabels: [],
      typeWasInferred: false,
    });

    const result = await handler(
      {
        platformSlug: "risk-calc",
        type: "BUG",
        title: sampleItem.title,
        description: sampleItem.description,
        forceCreate: false,
      },
      ctx,
    );

    expect(mockedCore).toHaveBeenCalledTimes(1);
    const call = mockedCore.mock.calls[0]?.[0];
    expect(call?.userId).toBe("usr_alice");
    expect(call?.platformSlug).toBe("risk-calc");
    expect(call?.type).toBe("BUG");
    expect(call?.forceCreate).toBe(false);

    expect(result.structuredContent.kind).toBe("created");
    if (result.structuredContent.kind !== "created") return;
    expect(result.structuredContent.feedback.id).toBe(sampleItem.id);
    expect(result.structuredContent.typeWasInferred).toBe(false);
    expect(result.structuredContent.droppedLabels).toEqual([]);

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toMatch(/Dashboard charts flicker/);
    expect(result.content[0].text).toMatch(/✅ Created at/);
    expect(result.content[0].text).toMatch(
      /https:\/\/pulse\.example\.com\/feedback\/fbk_new_001/,
    );
  });

  it("propagates labelNames, successSubtype, and forceCreate to the core", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: { ...sampleItem, type: "SUCCESS" },
      gamification: { pointsDelta: 8, isSuccess: true },
      droppedLabels: [],
      typeWasInferred: false,
    });

    await handler(
      {
        platformSlug: "risk-calc",
        type: "SUCCESS",
        title: "Saved 4 hours per week",
        description: "Automation cut my reporting overhead.",
        successSubtype: "TIME_SAVED",
        labels: ["automation", "win"],
        forceCreate: true,
      },
      ctx,
    );

    const call = mockedCore.mock.calls[0]?.[0];
    expect(call?.successSubtype).toBe("TIME_SAVED");
    expect(call?.labelNames).toEqual(["automation", "win"]);
    expect(call?.forceCreate).toBe(true);
    expect(call?.skipAi).toBeUndefined();
  });

  it("notes when AI inferred the type", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: { ...sampleItem, type: "FEATURE" },
      gamification: { pointsDelta: 5, isSuccess: false },
      droppedLabels: [],
      typeWasInferred: true,
    });

    const result = await handler(
      {
        platformSlug: "risk-calc",
        type: "OTHER",
        title: "Add column sorting to roadmap board",
        description: "Sort releases by target date so I can plan ahead.",
        forceCreate: false,
      },
      ctx,
    );
    if (result.structuredContent.kind !== "created") throw new Error("expected created");
    expect(result.structuredContent.typeWasInferred).toBe(true);
    expect(result.content[0].text).toMatch(/🤖 Type set to \*\*FEATURE\*\*/);
  });

  it("notes silently dropped labels", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: sampleItem,
      gamification: { pointsDelta: 5, isSuccess: false },
      droppedLabels: ["nope-this-label-does-not-exist"],
      typeWasInferred: false,
    });

    const result = await handler(
      {
        platformSlug: "risk-calc",
        type: "BUG",
        title: sampleItem.title,
        description: sampleItem.description,
        labels: ["nope-this-label-does-not-exist"],
        forceCreate: false,
      },
      ctx,
    );
    expect(result.content[0].text).toMatch(/Skipped unknown label/);
    expect(result.content[0].text).toMatch(/nope-this-label-does-not-exist/);
  });
});

describe("feedback_center_create_feedback handler — duplicate detection", () => {
  it("returns kind=duplicate with the existing item when the core flags one", async () => {
    mockedCore.mockResolvedValue({
      kind: "duplicate",
      existing: existingItem,
      similarity: 0.92,
      reason: "Both describe the same dashboard repaint flash.",
    });

    const result = await handler(
      {
        platformSlug: "risk-calc",
        type: "BUG",
        title: "Dashboard repaints on first load",
        description: "First-paint flash on the dashboard, very similar bug.",
        forceCreate: false,
      },
      ctx,
    );

    expect(result.structuredContent.kind).toBe("duplicate");
    if (result.structuredContent.kind !== "duplicate") return;
    expect(result.structuredContent.existing.id).toBe(existingItem.id);
    expect(result.structuredContent.similarity).toBeCloseTo(0.92);

    expect(result.content[0].text).toMatch(/Looks like a duplicate/);
    expect(result.content[0].text).toMatch(/92% match/);
    expect(result.content[0].text).toMatch(/forceCreate/);
    expect(result.content[0].text).toMatch(
      /https:\/\/pulse\.example\.com\/feedback\/fbk_existing_999/,
    );
  });

  it("forceCreate=true forwards the flag so the core skips dup detection", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: sampleItem,
      gamification: { pointsDelta: 5, isSuccess: false },
      droppedLabels: [],
      typeWasInferred: false,
    });

    await handler(
      {
        platformSlug: "risk-calc",
        type: "BUG",
        title: sampleItem.title,
        description: sampleItem.description,
        forceCreate: true,
      },
      ctx,
    );

    const call = mockedCore.mock.calls[0]?.[0];
    expect(call?.forceCreate).toBe(true);
  });
});

describe("feedback_center_create_feedback handler — error mapping", () => {
  it("translates platform_not_found into McpToolError(not_found)", async () => {
    mockedCore.mockRejectedValue(
      new CreateFeedbackCoreError("platform_not_found"),
    );

    await expect(
      handler(
        {
          platformSlug: "ghost-platform",
          type: "BUG",
          title: "Reasonable title",
          description: "Reasonable description over ten chars.",
          forceCreate: false,
        },
        ctx,
      ),
    ).rejects.toMatchObject({
      payload: { code: "not_found" },
    });
    await expect(
      handler(
        {
          platformSlug: "ghost-platform",
          type: "BUG",
          title: "Reasonable title",
          description: "Reasonable description over ten chars.",
          forceCreate: false,
        },
        ctx,
      ),
    ).rejects.toBeInstanceOf(McpToolError);
  });

  it("rethrows unknown errors unchanged", async () => {
    const boom = new Error("kaboom");
    mockedCore.mockRejectedValue(boom);

    await expect(
      handler(
        {
          platformSlug: "risk-calc",
          type: "BUG",
          title: "Reasonable title",
          description: "Reasonable description over ten chars.",
          forceCreate: false,
        },
        ctx,
      ),
    ).rejects.toBe(boom);
  });
});

describe("feedback_center_create_feedback — userId hardening", () => {
  it("only takes userId from the context, never from input", async () => {
    mockedCore.mockResolvedValue({
      kind: "created",
      feedback: sampleItem,
      gamification: { pointsDelta: 5, isSuccess: false },
      droppedLabels: [],
      typeWasInferred: false,
    });

    await handler(
      {
        platformSlug: "risk-calc",
        type: "BUG",
        title: sampleItem.title,
        description: sampleItem.description,
        forceCreate: false,
      },
      { userId: "usr_real_caller", baseUrl: "https://pulse.example.com" },
    );

    const call = mockedCore.mock.calls[0]?.[0];
    expect(call?.userId).toBe("usr_real_caller");
  });
});
