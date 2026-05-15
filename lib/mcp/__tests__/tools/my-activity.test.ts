import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type StoredFeedback = {
  id: string;
  title: string;
  description: string;
  type: string;
  status: string;
  voteScore: number;
  authorId: string;
  platformId: string;
  createdAt: Date;
  updatedAt: Date;
};

type StoredVote = {
  id: string;
  userId: string;
  feedbackId: string;
  value: number;
  createdAt: Date;
  updatedAt: Date;
};

type StoredWatcher = {
  id: string;
  userId: string;
  feedbackId: string;
  createdAt: Date;
};

type StoredComment = {
  id: string;
  userId: string;
  feedbackId: string;
  content: string;
  isOfficial: boolean;
  createdAt: Date;
  updatedAt: Date;
};

type StoredUserStats = {
  userId: string;
  totalPoints: number;
};

type StoredUserBadge = {
  userId: string;
  badgeKey: string;
  earnedAt: Date;
};

type StoredPlatform = { id: string; name: string; slug: string };
type StoredUser = { id: string; name: string | null };

const feedbackStore = new Map<string, StoredFeedback>();
const voteStore: StoredVote[] = [];
const watcherStore: StoredWatcher[] = [];
const commentStore: StoredComment[] = [];
const statsStore = new Map<string, StoredUserStats>();
const badgeStore: StoredUserBadge[] = [];
const platformStore = new Map<string, StoredPlatform>();
const userStore = new Map<string, StoredUser>();

function projectFeedback(fb: StoredFeedback) {
  const platform = platformStore.get(fb.platformId);
  const author = userStore.get(fb.authorId);
  return {
    ...fb,
    platform: platform ? { name: platform.name, slug: platform.slug } : { name: "X", slug: "x" },
    author: { name: author?.name ?? null },
    feedbackLabels: [] as Array<{ label: { name: string } }>,
    comments: commentStore
      .filter((c) => c.feedbackId === fb.id)
      .map((c) => ({ createdAt: c.createdAt })),
    votes: voteStore
      .filter((v) => v.feedbackId === fb.id)
      .map((v) => ({ createdAt: v.createdAt })),
  };
}

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where?: { authorId?: string; id?: { in?: string[] } };
          orderBy?: { updatedAt?: "asc" | "desc" };
          take?: number;
        } = {}) => {
          let rows = Array.from(feedbackStore.values());
          if (where?.authorId) rows = rows.filter((f) => f.authorId === where.authorId);
          if (where?.id?.in) {
            const set = new Set(where.id.in);
            rows = rows.filter((f) => set.has(f.id));
          }
          if (orderBy?.updatedAt === "desc") {
            rows = rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
          } else if (orderBy?.updatedAt === "asc") {
            rows = rows.sort((a, b) => a.updatedAt.getTime() - b.updatedAt.getTime());
          }
          if (typeof take === "number") rows = rows.slice(0, take);
          return rows.map(projectFeedback);
        },
      ),
    },
    vote: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where?: { userId?: string; value?: number };
          orderBy?: { createdAt?: "asc" | "desc" };
          take?: number;
        } = {}) => {
          let rows = voteStore.slice();
          if (where?.userId) rows = rows.filter((v) => v.userId === where.userId);
          if (where?.value !== undefined) rows = rows.filter((v) => v.value === where.value);
          if (orderBy?.createdAt === "desc") {
            rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          if (typeof take === "number") rows = rows.slice(0, take);
          return rows.map((v) => {
            const fb = feedbackStore.get(v.feedbackId);
            return { ...v, feedback: fb ? projectFeedback(fb) : null };
          });
        },
      ),
    },
    feedbackWatcher: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where?: { userId?: string };
          orderBy?: { createdAt?: "asc" | "desc" };
          take?: number;
        } = {}) => {
          let rows = watcherStore.slice();
          if (where?.userId) rows = rows.filter((w) => w.userId === where.userId);
          if (orderBy?.createdAt === "desc") {
            rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          if (typeof take === "number") rows = rows.slice(0, take);
          return rows.map((w) => {
            const fb = feedbackStore.get(w.feedbackId);
            return { ...w, feedback: fb ? projectFeedback(fb) : null };
          });
        },
      ),
    },
    comment: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          distinct,
          take,
        }: {
          where?: { userId?: string };
          orderBy?: { createdAt?: "asc" | "desc" };
          distinct?: string[];
          take?: number;
        } = {}) => {
          let rows = commentStore.slice();
          if (where?.userId) rows = rows.filter((c) => c.userId === where.userId);
          if (orderBy?.createdAt === "desc") {
            rows = rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          }
          if (distinct?.includes("feedbackId")) {
            const seen = new Set<string>();
            rows = rows.filter((c) => {
              if (seen.has(c.feedbackId)) return false;
              seen.add(c.feedbackId);
              return true;
            });
          }
          if (typeof take === "number") rows = rows.slice(0, take);
          return rows.map((c) => ({ feedbackId: c.feedbackId, createdAt: c.createdAt }));
        },
      ),
    },
    userStats: {
      findUnique: vi.fn(async ({ where }: { where: { userId: string } }) => {
        const s = statsStore.get(where.userId);
        return s ? { ...s } : null;
      }),
      count: vi.fn(
        async ({ where }: { where?: { totalPoints?: { gt?: number } } } = {}) => {
          let n = 0;
          for (const s of statsStore.values()) {
            if (where?.totalPoints?.gt !== undefined) {
              if (s.totalPoints > where.totalPoints.gt) n++;
            } else {
              n++;
            }
          }
          return n;
        },
      ),
    },
    userBadge: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
        }: {
          where?: { userId?: string };
          orderBy?: { earnedAt?: "asc" | "desc" };
        } = {}) => {
          let rows = badgeStore.slice();
          if (where?.userId) rows = rows.filter((b) => b.userId === where.userId);
          if (orderBy?.earnedAt === "desc") {
            rows = rows.sort((a, b) => b.earnedAt.getTime() - a.earnedAt.getTime());
          }
          return rows.map((b) => ({ badgeKey: b.badgeKey, earnedAt: b.earnedAt }));
        },
      ),
    },
  },
}));

import {
  TOOL_NAME,
  TOOL_DESCRIPTION,
  inputSchema,
  getMyActivityData,
  handleMyActivity,
  type MyActivityContext,
} from "@/lib/mcp/tools/my-activity";

const NOW = new Date("2026-05-15T12:00:00Z");
const BASE_URL = "https://pulse.example";

const USER_A = "user_alice";
const USER_B = "user_bob";

const PLAT_X = "plat_x";

function seedTwoUsers() {
  feedbackStore.clear();
  voteStore.length = 0;
  watcherStore.length = 0;
  commentStore.length = 0;
  statsStore.clear();
  badgeStore.length = 0;
  platformStore.clear();
  userStore.clear();

  platformStore.set(PLAT_X, { id: PLAT_X, name: "Risk Calc", slug: "risk-calc" });
  userStore.set(USER_A, { id: USER_A, name: "Alice" });
  userStore.set(USER_B, { id: USER_B, name: "Bob" });

  const t = (mins: number) => new Date(NOW.getTime() - mins * 60_000);

  // 4 authored by A, 1 by B
  for (let i = 0; i < 4; i++) {
    const id = `fbk_a_${i}`;
    feedbackStore.set(id, {
      id,
      title: `Alice feedback ${i}`,
      description: "desc",
      type: "BUG",
      status: "NEW",
      voteScore: i,
      authorId: USER_A,
      platformId: PLAT_X,
      createdAt: t(60 + i),
      updatedAt: t(i),
    });
  }
  feedbackStore.set("fbk_b_0", {
    id: "fbk_b_0",
    title: "Bob feedback",
    description: "desc",
    type: "BUG",
    status: "NEW",
    voteScore: 0,
    authorId: USER_B,
    platformId: PLAT_X,
    createdAt: t(120),
    updatedAt: t(120),
  });

  voteStore.push(
    { id: "v1", userId: USER_A, feedbackId: "fbk_b_0", value: 1, createdAt: t(5), updatedAt: t(5) },
    { id: "v2", userId: USER_A, feedbackId: "fbk_a_0", value: 1, createdAt: t(10), updatedAt: t(10) },
    { id: "v3", userId: USER_A, feedbackId: "fbk_a_1", value: -1, createdAt: t(20), updatedAt: t(20) },
    { id: "v4", userId: USER_B, feedbackId: "fbk_a_2", value: 1, createdAt: t(15), updatedAt: t(15) },
  );

  watcherStore.push(
    { id: "w1", userId: USER_A, feedbackId: "fbk_a_0", createdAt: t(30) },
    { id: "w2", userId: USER_A, feedbackId: "fbk_b_0", createdAt: t(40) },
    { id: "w3", userId: USER_B, feedbackId: "fbk_a_3", createdAt: t(35) },
  );

  commentStore.push(
    { id: "c1", userId: USER_A, feedbackId: "fbk_a_0", content: "x", isOfficial: false, createdAt: t(50), updatedAt: t(50) },
    { id: "c2", userId: USER_A, feedbackId: "fbk_a_0", content: "y", isOfficial: false, createdAt: t(45), updatedAt: t(45) },
    { id: "c3", userId: USER_A, feedbackId: "fbk_b_0", content: "z", isOfficial: false, createdAt: t(55), updatedAt: t(55) },
    { id: "c4", userId: USER_B, feedbackId: "fbk_a_2", content: "q", isOfficial: false, createdAt: t(25), updatedAt: t(25) },
  );

  statsStore.set(USER_A, { userId: USER_A, totalPoints: 800 });
  statsStore.set(USER_B, { userId: USER_B, totalPoints: 1200 });

  badgeStore.push(
    { userId: USER_A, badgeKey: "FIRST_VOTE", earnedAt: t(100) },
    { userId: USER_A, badgeKey: "FIRST_COMMENT", earnedAt: t(70) },
    { userId: USER_B, badgeKey: "FIRST_VOTE", earnedAt: t(200) },
  );
}

function ctxFor(userId: string): MyActivityContext {
  return { userId, baseUrl: BASE_URL };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  seedTwoUsers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("feedback_center_get_my_activity — metadata", () => {
  it("exposes a stable tool name", () => {
    expect(TOOL_NAME).toBe("feedback_center_get_my_activity");
  });

  it("documents discovery triggers in description", () => {
    expect(TOOL_DESCRIPTION).toMatch(/authored|voted|watched|commented/i);
    expect(TOOL_DESCRIPTION).toMatch(/Pulse stats|what.*submitted|what.*watching/i);
  });
});

describe("feedback_center_get_my_activity — input schema", () => {
  it("defaults kind to 'all' and limit to 10", () => {
    const parsed = inputSchema.parse({});
    expect(parsed.kind).toBe("all");
    expect(parsed.limit).toBe(10);
  });

  it("rejects unknown keys including userId injection", () => {
    expect(() =>
      inputSchema.parse({ kind: "all", userId: USER_B } as unknown),
    ).toThrow();
    expect(() => inputSchema.parse({ userId: USER_B } as unknown)).toThrow();
  });

  it("rejects out-of-range limit", () => {
    expect(() => inputSchema.parse({ limit: 0 })).toThrow();
    expect(() => inputSchema.parse({ limit: 51 })).toThrow();
    expect(() => inputSchema.parse({ limit: -1 })).toThrow();
  });

  it("accepts every documented kind", () => {
    for (const kind of ["authored", "voted", "watching", "commented", "all"] as const) {
      expect(inputSchema.parse({ kind }).kind).toBe(kind);
    }
    expect(() => inputSchema.parse({ kind: "wat" } as unknown)).toThrow();
  });
});

describe("feedback_center_get_my_activity — kind branches", () => {
  it("authored: only the caller's authored feedback", async () => {
    const data = await getMyActivityData(
      { kind: "authored", limit: 10 },
      ctxFor(USER_A),
    );
    expect(data.authored.length).toBe(4);
    for (const item of data.authored) {
      expect(item.id.startsWith("fbk_a_")).toBe(true);
      expect(item.authorName).toBe("Alice");
    }
    expect(data.voted).toEqual([]);
    expect(data.watching).toEqual([]);
    expect(data.commented).toEqual([]);
  });

  it("voted: only positive votes by caller, no other users", async () => {
    const data = await getMyActivityData(
      { kind: "voted", limit: 10 },
      ctxFor(USER_A),
    );
    const ids = data.voted.map((f) => f.id);
    expect(ids).toContain("fbk_b_0");
    expect(ids).toContain("fbk_a_0");
    expect(ids).not.toContain("fbk_a_1");
    expect(ids).not.toContain("fbk_a_2");
  });

  it("watching: only the caller's watched feedback", async () => {
    const data = await getMyActivityData(
      { kind: "watching", limit: 10 },
      ctxFor(USER_A),
    );
    const ids = data.watching.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["fbk_a_0", "fbk_b_0"]));
    expect(ids).not.toContain("fbk_a_3");
  });

  it("commented: distinct feedback ids the caller has commented on", async () => {
    const data = await getMyActivityData(
      { kind: "commented", limit: 10 },
      ctxFor(USER_A),
    );
    const ids = data.commented.map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(["fbk_a_0", "fbk_b_0"]));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain("fbk_a_2");
  });
});

describe("feedback_center_get_my_activity — all mode budget split", () => {
  it("limit=10 splits to ceil(10/4)=3 per kind", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 10 },
      ctxFor(USER_A),
    );
    expect(data.authored.length).toBeLessThanOrEqual(3);
    expect(data.voted.length).toBeLessThanOrEqual(3);
    expect(data.watching.length).toBeLessThanOrEqual(3);
    expect(data.commented.length).toBeLessThanOrEqual(3);
  });

  it("limit=4 splits to 1 per kind", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 4 },
      ctxFor(USER_A),
    );
    expect(data.authored.length).toBeLessThanOrEqual(1);
    expect(data.voted.length).toBeLessThanOrEqual(1);
    expect(data.watching.length).toBeLessThanOrEqual(1);
    expect(data.commented.length).toBeLessThanOrEqual(1);
  });

  it("limit=1 still returns at least 1 per kind when data exists", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 1 },
      ctxFor(USER_A),
    );
    expect(data.authored.length).toBe(1);
    expect(data.voted.length).toBe(1);
    expect(data.watching.length).toBe(1);
    expect(data.commented.length).toBe(1);
  });
});

describe("feedback_center_get_my_activity — stats and badges", () => {
  it("computes rank as 1 + count of users with strictly more points", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 10 },
      ctxFor(USER_A),
    );
    expect(data.stats).toEqual({ points: 800, rank: 2 });
  });

  it("returns the caller's badges, newest first", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 10 },
      ctxFor(USER_A),
    );
    expect(data.badges.map((b) => b.key)).toEqual([
      "FIRST_COMMENT",
      "FIRST_VOTE",
    ]);
    expect(data.badges.every((b) => typeof b.earnedAt === "string")).toBe(true);
  });

  it("never leaks another user's badges", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 10 },
      ctxFor(USER_A),
    );
    const earnedAtSet = new Set(data.badges.map((b) => b.earnedAt));
    const bobsBadge = badgeStore.find(
      (b) => b.userId === USER_B && b.badgeKey === "FIRST_VOTE",
    );
    if (bobsBadge) {
      expect(earnedAtSet.has(bobsBadge.earnedAt.toISOString())).toBe(false);
    }
  });
});

describe("feedback_center_get_my_activity — empty state", () => {
  const NEW_USER = "user_empty";

  beforeEach(() => {
    userStore.set(NEW_USER, { id: NEW_USER, name: "Newbie" });
  });

  it("returns null stats and empty arrays when user has no activity", async () => {
    const data = await getMyActivityData(
      { kind: "all", limit: 10 },
      ctxFor(NEW_USER),
    );
    expect(data.stats).toBeNull();
    expect(data.badges).toEqual([]);
    expect(data.authored).toEqual([]);
    expect(data.voted).toEqual([]);
    expect(data.watching).toEqual([]);
    expect(data.commented).toEqual([]);
  });

  it("handler renders friendly Markdown without throwing", async () => {
    const result = await handleMyActivity({}, ctxFor(NEW_USER));
    expect(result.content[0].type).toBe("text");
    const md = result.content[0].text;
    expect(md).toMatch(/# Your Feedback Center/);
    expect(md).toMatch(/No points yet/);
    expect(md).toMatch(/haven't filed any feedback/);
  });
});

describe("feedback_center_get_my_activity — handler envelope", () => {
  it("returns content[] + structuredContent shape", async () => {
    const result = await handleMyActivity({ kind: "all" }, ctxFor(USER_A));
    expect(Array.isArray(result.content)).toBe(true);
    expect(result.content[0].type).toBe("text");
    expect(typeof result.content[0].text).toBe("string");
    expect(result.structuredContent).toMatchObject({
      stats: expect.objectContaining({ points: 800 }),
      authored: expect.any(Array),
      voted: expect.any(Array),
      watching: expect.any(Array),
      commented: expect.any(Array),
    });
  });

  it("structuredContent items match ExternalFeedbackItem shape with no email field", async () => {
    const result = await handleMyActivity({ kind: "all" }, ctxFor(USER_A));
    const everyItem = [
      ...result.structuredContent.authored,
      ...result.structuredContent.voted,
      ...result.structuredContent.watching,
      ...result.structuredContent.commented,
    ];
    expect(everyItem.length).toBeGreaterThan(0);
    for (const item of everyItem) {
      expect(item).toMatchObject({
        id: expect.any(String),
        title: expect.any(String),
        type: expect.any(String),
        status: expect.any(String),
        voteScore: expect.any(Number),
        platformSlug: expect.any(String),
        platformName: expect.any(String),
        authorName: expect.any(String),
        labels: expect.any(Array),
        commentCount: expect.any(Number),
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        lastActivityAt: expect.any(String),
      });
      expect((item as unknown as Record<string, unknown>).email).toBeUndefined();
      expect((item as unknown as Record<string, unknown>).authorEmail).toBeUndefined();
    }
  });

  it("renders feedback links against ctx.baseUrl", async () => {
    const result = await handleMyActivity({ kind: "all" }, ctxFor(USER_A));
    expect(result.content[0].text).toContain(`${BASE_URL}/feedback/`);
  });
});

describe("feedback_center_get_my_activity — userId injection defense", () => {
  it("schema rejects userId in the LLM-supplied arguments", () => {
    expect(() =>
      inputSchema.parse({ kind: "voted", userId: USER_B } as unknown),
    ).toThrow();
  });

  it("handler refuses to parse userId-bearing input even with valid kind", async () => {
    await expect(
      handleMyActivity({ kind: "voted", userId: USER_B }, ctxFor(USER_A)),
    ).rejects.toThrow();
  });

  it("ctx.userId is the only source of identity — A's call returns A's authored, never B's", async () => {
    const data = await getMyActivityData(
      { kind: "authored", limit: 50 },
      ctxFor(USER_A),
    );
    expect(data.authored.every((f) => f.id.startsWith("fbk_a_"))).toBe(true);
    expect(data.authored.find((f) => f.id === "fbk_b_0")).toBeUndefined();
  });
});
