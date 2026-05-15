import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type StoredFeedback = {
  id: string;
  title: string;
  authorId: string;
  voteScore: number;
};

type StoredVote = {
  id: string;
  userId: string;
  feedbackId: string;
  value: number;
};

type StoredUserStats = {
  userId: string;
  totalPoints: number;
  voteCount: number;
  commentCount: number;
  ideaCount: number;
  successCount: number;
  releaseReadCount: number;
};

const feedbackStore = new Map<string, StoredFeedback>();
const voteStore: StoredVote[] = [];
const statsStore = new Map<string, StoredUserStats>();

function resetStores() {
  feedbackStore.clear();
  voteStore.length = 0;
  statsStore.clear();
}

function seedStats(userId: string): StoredUserStats {
  if (!statsStore.has(userId)) {
    statsStore.set(userId, {
      userId,
      totalPoints: 0,
      voteCount: 0,
      commentCount: 0,
      ideaCount: 0,
      successCount: 0,
      releaseReadCount: 0,
    });
  }
  return statsStore.get(userId)!;
}

let nextVoteId = 1;

const txHandle = {
  vote: {
    findUnique: vi.fn(
      async ({
        where,
      }: {
        where: {
          userId_feedbackId?: { userId: string; feedbackId: string };
        };
      }) => {
        const k = where.userId_feedbackId;
        if (!k) return null;
        return (
          voteStore.find(
            (v) => v.userId === k.userId && v.feedbackId === k.feedbackId,
          ) ?? null
        );
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: { userId: string; feedbackId: string; value: number };
      }) => {
        const id = `vote_${nextVoteId++}`;
        const row = { id, ...data };
        voteStore.push(row);
        return row;
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const idx = voteStore.findIndex((v) => v.id === where.id);
      if (idx >= 0) voteStore.splice(idx, 1);
      return {};
    }),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { value: number };
      }) => {
        const row = voteStore.find((v) => v.id === where.id);
        if (row) row.value = data.value;
        return row;
      },
    ),
    count: vi.fn(
      async ({
        where,
      }: {
        where: { feedbackId?: string; userId?: string; value: number };
      }) =>
        voteStore.filter((v) => {
          if (where.feedbackId && v.feedbackId !== where.feedbackId) return false;
          if (where.userId && v.userId !== where.userId) return false;
          return v.value === where.value;
        }).length,
    ),
  },
  feedback: {
    update: vi.fn(
      async ({
        where,
        data,
        select,
      }: {
        where: { id: string };
        data: { voteScore: number };
        select?: { voteScore?: boolean };
      }) => {
        const fb = feedbackStore.get(where.id);
        if (!fb) return null;
        fb.voteScore = data.voteScore;
        if (select?.voteScore) return { voteScore: fb.voteScore };
        return fb;
      },
    ),
    count: vi.fn(async () => 0),
  },
  notification: {
    createMany: vi.fn(async () => ({ count: 0 })),
  },
  userStats: {
    findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => {
      return statsStore.get(where.userId) ?? null;
    }),
    upsert: vi.fn(
      async ({
        where,
        create,
        update,
      }: {
        where: { userId: string };
        create: StoredUserStats;
        update: Partial<StoredUserStats>;
      }) => {
        const existing = statsStore.get(where.userId);
        if (existing) {
          Object.assign(existing, update);
          return existing;
        }
        statsStore.set(where.userId, { ...create });
        return statsStore.get(where.userId)!;
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { userId: string };
        data: Partial<{
          totalPoints: { increment?: number; decrement?: number };
          voteCount: { increment?: number; decrement?: number };
        }>;
      }) => {
        const stats = seedStats(where.userId);
        if (data.totalPoints?.increment) stats.totalPoints += data.totalPoints.increment;
        if (data.totalPoints?.decrement) stats.totalPoints -= data.totalPoints.decrement;
        if (data.voteCount?.increment) stats.voteCount += data.voteCount.increment;
        if (data.voteCount?.decrement) stats.voteCount -= data.voteCount.decrement;
        return stats;
      },
    ),
  },
  comment: { count: vi.fn(async () => 0) },
  releaseRead: { count: vi.fn(async () => 0) },
  userBadge: {
    findMany: vi.fn(async () => []),
    createMany: vi.fn(async () => ({ count: 0 })),
  },
};

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: Record<string, boolean>;
        }) => {
          const fb = feedbackStore.get(where.id);
          if (!fb) return null;
          if (!select) return fb;
          const out: Record<string, unknown> = {};
          if (select.title) out.title = fb.title;
          if (select.authorId) out.authorId = fb.authorId;
          if (select.voteScore) out.voteScore = fb.voteScore;
          return out;
        },
      ),
      count: vi.fn(async () => 0),
    },
    vote: {
      findUnique: vi.fn(
        async ({
          where,
        }: {
          where: {
            userId_feedbackId?: { userId: string; feedbackId: string };
          };
        }) => {
          const k = where.userId_feedbackId;
          if (!k) return null;
          return (
            voteStore.find(
              (v) => v.userId === k.userId && v.feedbackId === k.feedbackId,
            ) ?? null
          );
        },
      ),
    },
    $transaction: vi.fn(
      async (cb: (tx: typeof txHandle) => Promise<unknown>) => cb(txHandle),
    ),
  },
}));

import { McpToolError } from "@/lib/mcp/errors";
import {
  voteDefinition,
  voteHandler,
  voteName,
  voteDescription,
  unvoteDefinition,
  unvoteHandler,
  unvoteName,
  unvoteDescription,
  inputSchema,
} from "@/lib/mcp/tools/vote";

const ALICE = "user_alice";
const BOB = "user_bob";
const FBK = "fbk_x";

function seedFeedback(args: { id?: string; authorId: string; title?: string; voteScore?: number } = { authorId: BOB }) {
  const id = args.id ?? FBK;
  feedbackStore.set(id, {
    id,
    title: args.title ?? "Sample feedback",
    authorId: args.authorId,
    voteScore: args.voteScore ?? 0,
  });
  return id;
}

beforeEach(() => {
  resetStores();
  nextVoteId = 1;
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("feedback_center_vote / feedback_center_unvote metadata", () => {
  it("exports canonical names and definitions", () => {
    expect(voteName).toBe("feedback_center_vote");
    expect(unvoteName).toBe("feedback_center_unvote");
    expect(voteDefinition.name).toBe("feedback_center_vote");
    expect(unvoteDefinition.name).toBe("feedback_center_unvote");
  });

  it("descriptions explain when to use each tool and reference the sibling", () => {
    expect(voteDescription.length).toBeGreaterThan(40);
    expect(voteDescription).toMatch(/feedback_center_unvote/);
    expect(unvoteDescription.length).toBeGreaterThan(40);
    expect(unvoteDescription).toMatch(/feedback_center_unvote|unvote/i);
    expect(unvoteDescription).toMatch(/idempotent/i);
  });

  it("input schema rejects unknown keys (.strict)", () => {
    expect(inputSchema.safeParse({ feedbackId: FBK }).success).toBe(true);
    expect(
      inputSchema.safeParse({ feedbackId: FBK, userId: "evil" }).success,
    ).toBe(false);
  });

  it("validates feedbackId presence", () => {
    expect(inputSchema.safeParse({}).success).toBe(false);
    expect(inputSchema.safeParse({ feedbackId: "" }).success).toBe(false);
  });
});

describe("feedback_center_vote handler", () => {
  it("creates a vote on someone else's feedback and increments voteScore", async () => {
    seedFeedback({ authorId: BOB, title: "Add dark mode" });

    const result = await voteHandler({ feedbackId: FBK }, { userId: ALICE });

    expect(result.structuredContent).toEqual({
      voteScore: 1,
      userVote: 1,
      action: "voted",
    });
    expect(result.content[0].text).toMatch(/Voted on \*\*Add dark mode\*\*/);
    expect(result.content[0].text).toMatch(/Total: 1 votes/);
    expect(voteStore).toHaveLength(1);
    expect(voteStore[0]).toMatchObject({
      userId: ALICE,
      feedbackId: FBK,
      value: 1,
    });
  });

  it("rejects self-voting with self_vote_not_allowed", async () => {
    seedFeedback({ authorId: ALICE });

    await expect(
      voteHandler({ feedbackId: FBK }, { userId: ALICE }),
    ).rejects.toBeInstanceOf(McpToolError);
    await expect(
      voteHandler({ feedbackId: FBK }, { userId: ALICE }),
    ).rejects.toMatchObject({
      payload: { code: "self_vote_not_allowed" },
    });
    expect(voteStore).toHaveLength(0);
  });

  it("returns not_found for missing feedback", async () => {
    await expect(
      voteHandler({ feedbackId: "fbk_missing" }, { userId: ALICE }),
    ).rejects.toMatchObject({
      payload: {
        code: "not_found",
        next_action: expect.stringMatching(/feedback_center_search_feedback/),
      },
    });
  });

  it("toggles off (unvotes) when the same user votes a second time", async () => {
    seedFeedback({ authorId: BOB });

    const first = await voteHandler({ feedbackId: FBK }, { userId: ALICE });
    expect(first.structuredContent.userVote).toBe(1);

    const second = await voteHandler({ feedbackId: FBK }, { userId: ALICE });
    expect(second.structuredContent).toEqual({
      voteScore: 0,
      userVote: null,
      action: "unvoted",
    });
    expect(second.content[0].text).toMatch(/Vote removed from/);
    expect(voteStore).toHaveLength(0);
  });

  it("updates gamification stats on vote (points +1, voteCount +1)", async () => {
    seedFeedback({ authorId: BOB });

    await voteHandler({ feedbackId: FBK }, { userId: ALICE });

    const stats = statsStore.get(ALICE);
    expect(stats).toBeDefined();
    expect(stats!.totalPoints).toBe(1);
    expect(stats!.voteCount).toBe(1);
  });
});

describe("feedback_center_unvote handler", () => {
  it("returns no_op when not currently voting (idempotent, no state change)", async () => {
    seedFeedback({ authorId: BOB, title: "Add dark mode", voteScore: 0 });

    const result = await unvoteHandler({ feedbackId: FBK }, { userId: ALICE });

    expect(result.structuredContent).toEqual({
      voteScore: 0,
      userVote: null,
      action: "no_op",
    });
    expect(result.content[0].text).toMatch(/Not currently voting/);
    expect(voteStore).toHaveLength(0);
    expect(statsStore.size).toBe(0);
  });

  it("removes an existing vote and decrements voteScore", async () => {
    seedFeedback({ authorId: BOB, voteScore: 1 });
    await voteHandler({ feedbackId: FBK }, { userId: ALICE });
    expect(voteStore).toHaveLength(1);

    const result = await unvoteHandler({ feedbackId: FBK }, { userId: ALICE });

    expect(result.structuredContent).toEqual({
      voteScore: 0,
      userVote: null,
      action: "unvoted",
    });
    expect(result.content[0].text).toMatch(/Vote removed/);
    expect(voteStore).toHaveLength(0);
  });

  it("throws not_found for missing feedback", async () => {
    await expect(
      unvoteHandler({ feedbackId: "fbk_missing" }, { userId: ALICE }),
    ).rejects.toMatchObject({
      payload: { code: "not_found" },
    });
  });

  it("calling unvote twice is safe (second call is no_op)", async () => {
    seedFeedback({ authorId: BOB });
    await voteHandler({ feedbackId: FBK }, { userId: ALICE });

    const first = await unvoteHandler({ feedbackId: FBK }, { userId: ALICE });
    expect(first.structuredContent.action).toBe("unvoted");

    const second = await unvoteHandler({ feedbackId: FBK }, { userId: ALICE });
    expect(second.structuredContent.action).toBe("no_op");
    expect(voteStore).toHaveLength(0);
  });
});
