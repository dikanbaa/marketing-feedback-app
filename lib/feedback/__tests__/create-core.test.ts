import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => {
  return {
    prisma: {
      feedback: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
      },
      label: {
        findMany: vi.fn(),
      },
      $transaction: vi.fn(),
    },
  };
});

vi.mock("@/lib/platforms/queries", () => ({
  getPlatformBySlug: vi.fn(),
}));

vi.mock("@/lib/feedback/watchers", () => ({
  watchFeedback: vi.fn(),
}));

vi.mock("@/lib/gamification/update-user-stats", () => ({
  applyGamificationEvent: vi.fn(),
}));

vi.mock("@/lib/llm/categorization", () => ({
  suggestFeedbackType: vi.fn(),
}));

vi.mock("@/lib/llm/duplicate-detection", () => ({
  detectDuplicates: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { watchFeedback } from "@/lib/feedback/watchers";
import { applyGamificationEvent } from "@/lib/gamification/update-user-stats";
import { suggestFeedbackType } from "@/lib/llm/categorization";
import { detectDuplicates } from "@/lib/llm/duplicate-detection";
import { getPlatformBySlug } from "@/lib/platforms/queries";

import {
  createFeedbackCore,
  CreateFeedbackCoreError,
} from "@/lib/feedback/create-core";

const mockedFindMany = vi.mocked(prisma.feedback.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const mockedFindUnique = vi.mocked(prisma.feedback.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;
const mockedLabelFindMany = vi.mocked(prisma.label.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const mockedTransaction = vi.mocked(prisma.$transaction) as unknown as ReturnType<
  typeof vi.fn
>;
const mockedGetPlatform = vi.mocked(getPlatformBySlug) as unknown as ReturnType<
  typeof vi.fn
>;
const mockedWatch = vi.mocked(watchFeedback) as unknown as ReturnType<typeof vi.fn>;
const mockedGamification = vi.mocked(
  applyGamificationEvent,
) as unknown as ReturnType<typeof vi.fn>;
const mockedSuggestType = vi.mocked(
  suggestFeedbackType,
) as unknown as ReturnType<typeof vi.fn>;
const mockedDetectDuplicates = vi.mocked(
  detectDuplicates,
) as unknown as ReturnType<typeof vi.fn>;

const PLATFORM = { id: "plt_001", slug: "risk-calc", name: "Risk Calc" };

const FRESH_ROW = {
  id: "fbk_new_001",
  title: "Sample title",
  description: "Sample description, more than ten chars.",
  type: "BUG",
  status: "NEW",
  voteScore: 0,
  createdAt: new Date("2026-05-15T12:00:00Z"),
  updatedAt: new Date("2026-05-15T12:00:00Z"),
  platform: { slug: PLATFORM.slug, name: PLATFORM.name },
  author: { name: "Alice" },
  feedbackLabels: [],
  comments: [],
  votes: [],
  _count: { comments: 0 },
};

const txClient = {
  feedback: {
    create: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  notification: {
    createMany: vi.fn(),
  },
};

beforeEach(() => {
  mockedFindMany.mockReset();
  mockedFindUnique.mockReset();
  mockedLabelFindMany.mockReset();
  mockedTransaction.mockReset();
  mockedGetPlatform.mockReset();
  mockedWatch.mockReset();
  mockedGamification.mockReset();
  mockedSuggestType.mockReset();
  mockedDetectDuplicates.mockReset();

  txClient.feedback.create.mockReset();
  txClient.feedback.findUniqueOrThrow.mockReset();
  txClient.notification.createMany.mockReset();

  mockedGetPlatform.mockResolvedValue(PLATFORM);
  mockedFindMany.mockResolvedValue([]);
  mockedLabelFindMany.mockResolvedValue([]);
  txClient.feedback.create.mockResolvedValue({ id: FRESH_ROW.id });
  txClient.feedback.findUniqueOrThrow.mockResolvedValue(FRESH_ROW);
  txClient.notification.createMany.mockResolvedValue({ count: 0 });
  mockedTransaction.mockImplementation(async (cb: (tx: typeof txClient) => unknown) => cb(txClient));
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createFeedbackCore — happy path", () => {
  it("creates feedback, auto-watches, and fires gamification (idea points)", async () => {
    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      skipAi: true,
    });

    expect(result.kind).toBe("created");
    if (result.kind !== "created") return;

    expect(result.feedback.id).toBe(FRESH_ROW.id);
    expect(mockedWatch).toHaveBeenCalledTimes(1);
    expect(mockedWatch.mock.calls[0]?.[1]).toEqual({
      feedbackId: FRESH_ROW.id,
      userId: "usr_alice",
    });

    expect(mockedGamification).toHaveBeenCalledTimes(1);
    const gamArgs = mockedGamification.mock.calls[0]?.[1];
    expect(gamArgs.userId).toBe("usr_alice");
    expect(gamArgs.pointsDelta).toBe(5);
    expect(gamArgs.ideaDelta).toBe(1);
    expect(gamArgs.successDelta).toBe(0);

    expect(result.gamification).toEqual({ pointsDelta: 5, isSuccess: false });
    expect(result.typeWasInferred).toBe(false);
    expect(result.droppedLabels).toEqual([]);
  });

  it("awards SUCCESS points when type is SUCCESS", async () => {
    txClient.feedback.findUniqueOrThrow.mockResolvedValue({
      ...FRESH_ROW,
      type: "SUCCESS",
    });

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "SUCCESS",
      title: "Saved hours",
      description: "Automation cut my reporting overhead.",
      skipAi: true,
    });
    if (result.kind !== "created") throw new Error("expected created");

    const gamArgs = mockedGamification.mock.calls[0]?.[1];
    expect(gamArgs.pointsDelta).toBe(8);
    expect(gamArgs.successDelta).toBe(1);
    expect(gamArgs.ideaDelta).toBe(0);
    expect(result.gamification.isSuccess).toBe(true);
  });

  it("does NOT call notification.createMany when no mentionIds passed", async () => {
    await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      skipAi: true,
    });
    expect(txClient.notification.createMany).not.toHaveBeenCalled();
  });

  it("DOES call notification.createMany when mentionIds passed", async () => {
    await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      mentionIds: ["usr_bob", "usr_carol"],
      skipAi: true,
    });
    expect(txClient.notification.createMany).toHaveBeenCalledTimes(1);
    const data = txClient.notification.createMany.mock.calls[0]?.[0];
    expect(data.data).toHaveLength(2);
    expect(data.data[0]).toMatchObject({
      userId: "usr_bob",
      feedbackId: FRESH_ROW.id,
      type: "MENTION",
    });
  });
});

describe("createFeedbackCore — duplicate detection", () => {
  it("returns kind=duplicate without creating when a high-confidence match is found", async () => {
    mockedFindMany.mockResolvedValue([
      { id: "fbk_existing_999", title: "Same bug", description: "..." },
    ]);
    mockedDetectDuplicates.mockResolvedValue([
      { id: "fbk_existing_999", confidence: 0.95, reason: "Same paint flash" },
    ]);
    mockedFindUnique.mockResolvedValue({
      ...FRESH_ROW,
      id: "fbk_existing_999",
      title: "Existing bug",
      voteScore: 14,
    });

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "New similar bug",
      description: "Description well over ten chars.",
    });

    expect(result.kind).toBe("duplicate");
    if (result.kind !== "duplicate") return;
    expect(result.existing.id).toBe("fbk_existing_999");
    expect(result.similarity).toBeCloseTo(0.95);
    expect(mockedTransaction).not.toHaveBeenCalled();
    expect(mockedGamification).not.toHaveBeenCalled();
  });

  it("ignores low-confidence matches", async () => {
    mockedFindMany.mockResolvedValue([
      { id: "fbk_existing_999", title: "Same bug", description: "..." },
    ]);
    mockedDetectDuplicates.mockResolvedValue([
      { id: "fbk_existing_999", confidence: 0.3, reason: "Maybe related" },
    ]);

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "New title",
      description: "Description well over ten chars.",
    });
    expect(result.kind).toBe("created");
  });

  it("forceCreate=true skips dup detection", async () => {
    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      forceCreate: true,
    });

    expect(result.kind).toBe("created");
    expect(mockedDetectDuplicates).not.toHaveBeenCalled();
    expect(mockedFindMany).not.toHaveBeenCalled();
  });

  it("skipAi=true skips dup detection AND categorization", async () => {
    await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "OTHER",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      skipAi: true,
    });
    expect(mockedDetectDuplicates).not.toHaveBeenCalled();
    expect(mockedSuggestType).not.toHaveBeenCalled();
  });

  it("swallows LLM dup-detection failures and proceeds with create", async () => {
    mockedFindMany.mockResolvedValue([
      { id: "fbk_x", title: "x", description: "x" },
    ]);
    mockedDetectDuplicates.mockRejectedValue(new Error("LLM down"));

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
    });
    expect(result.kind).toBe("created");
  });
});

describe("createFeedbackCore — AI categorization", () => {
  it("infers type when input type is OTHER and skipAi is false", async () => {
    mockedSuggestType.mockResolvedValue("FEATURE");
    txClient.feedback.findUniqueOrThrow.mockResolvedValue({
      ...FRESH_ROW,
      type: "FEATURE",
    });

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "OTHER",
      title: "Add column sorting",
      description: "Sort releases by target date.",
    });
    if (result.kind !== "created") throw new Error("expected created");
    expect(result.typeWasInferred).toBe(true);

    const createdData = txClient.feedback.create.mock.calls[0]?.[0];
    expect(createdData.data.type).toBe("FEATURE");
  });

  it("does NOT override type when AI returns OTHER again", async () => {
    mockedSuggestType.mockResolvedValue("OTHER");

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "OTHER",
      title: "Random thought",
      description: "I had this random thought.",
    });
    if (result.kind !== "created") throw new Error("expected created");
    expect(result.typeWasInferred).toBe(false);
  });

  it("swallows categorization errors and uses original type", async () => {
    mockedSuggestType.mockRejectedValue(new Error("LLM down"));

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "OTHER",
      title: "Random thought",
      description: "I had this random thought.",
    });
    if (result.kind !== "created") throw new Error("expected created");
    expect(result.typeWasInferred).toBe(false);
    expect(mockedSuggestType).toHaveBeenCalledTimes(1);
  });
});

describe("createFeedbackCore — labels", () => {
  it("resolves known labels and silently drops unknowns", async () => {
    mockedLabelFindMany.mockResolvedValue([
      { id: "lbl_1", name: "automation" },
    ]);

    const result = await createFeedbackCore({
      userId: "usr_alice",
      platformSlug: "risk-calc",
      type: "BUG",
      title: "Sample title",
      description: "Sample description, more than ten chars.",
      labelNames: ["automation", "ghost-label"],
      skipAi: true,
    });

    if (result.kind !== "created") throw new Error("expected created");
    expect(result.droppedLabels).toEqual(["ghost-label"]);

    const createCall = txClient.feedback.create.mock.calls[0]?.[0];
    expect(createCall.data.feedbackLabels).toEqual({
      create: [{ labelId: "lbl_1" }],
    });
  });
});

describe("createFeedbackCore — error handling", () => {
  it("throws CreateFeedbackCoreError(platform_not_found) when slug is unknown", async () => {
    mockedGetPlatform.mockResolvedValue(null);

    await expect(
      createFeedbackCore({
        userId: "usr_alice",
        platformSlug: "ghost",
        type: "BUG",
        title: "Sample title",
        description: "Sample description, more than ten chars.",
        skipAi: true,
      }),
    ).rejects.toBeInstanceOf(CreateFeedbackCoreError);
  });
});
