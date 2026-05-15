import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    platform: {
      findUnique: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    userStats: {
      findUnique: vi.fn(),
      count: vi.fn(),
    },
    userBadge: {
      findMany: vi.fn(),
    },
    vote: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    feedbackWatcher: {
      findMany: vi.fn(),
      count: vi.fn(),
    },
    comment: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import { McpToolError } from "@/lib/mcp/errors";
import {
  getAllResources,
  resources,
  type ResourceContext,
} from "@/lib/mcp/resources";
import { FIXTURE_NOW } from "./fixtures";

const fbFindUnique = vi.mocked(prisma.feedback.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;
const fbFindMany = vi.mocked(prisma.feedback.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const fbCount = vi.mocked(prisma.feedback.count) as unknown as ReturnType<
  typeof vi.fn
>;
const platFindUnique = vi.mocked(prisma.platform.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;
const userFindUnique = vi.mocked(prisma.user.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;
const statsFindUnique = vi.mocked(prisma.userStats.findUnique) as unknown as ReturnType<
  typeof vi.fn
>;
const statsCount = vi.mocked(prisma.userStats.count) as unknown as ReturnType<
  typeof vi.fn
>;
const badgeFindMany = vi.mocked(prisma.userBadge.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const voteFindMany = vi.mocked(prisma.vote.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const voteCount = vi.mocked(prisma.vote.count) as unknown as ReturnType<typeof vi.fn>;
const watcherFindMany = vi.mocked(prisma.feedbackWatcher.findMany) as unknown as ReturnType<
  typeof vi.fn
>;
const watcherCount = vi.mocked(prisma.feedbackWatcher.count) as unknown as ReturnType<
  typeof vi.fn
>;
const commentFindMany = vi.mocked(prisma.comment.findMany) as unknown as ReturnType<
  typeof vi.fn
>;

const BASE_URL = "https://pulse.example";
const USER_A = "user_alice";
const USER_B = "user_bob";

const ctx: ResourceContext = { baseUrl: BASE_URL, userId: USER_A };

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

const sampleFeedbackRow = {
  id: "fbk_a1b2c3",
  title: "Dashboard charts flicker on first load in dark mode",
  description: "Chart panels flash white briefly.",
  type: "BUG",
  status: "IN_PROGRESS",
  voteScore: 42,
  duplicateOfId: null,
  createdAt: new Date("2026-05-13T12:00:00Z"),
  updatedAt: new Date("2026-05-15T11:59:50Z"),
  platform: { slug: "risk-calc", name: "Risk Calc" },
  author: { name: "Priya S." },
  feedbackLabels: [{ label: { name: "dark-mode" } }],
  comments: [
    {
      id: "cmt_001",
      content: "Triaged.",
      isOfficial: true,
      createdAt: new Date("2026-05-15T11:00:00Z"),
      user: { name: "Owen R." },
    },
  ],
  _count: { comments: 1, votes: 47 },
};

const samplePlatform = {
  id: "plat_001",
  name: "Risk Calc",
  slug: "risk-calc",
  description: "Credit risk modeling.",
  serviceStatus: "OPERATIONAL",
  _count: { feedback: 184 },
};

function platformFeedbackRow(id: string, title: string) {
  return {
    id,
    title,
    description: "desc",
    type: "BUG",
    status: "NEW",
    voteScore: 5,
    createdAt: new Date("2026-05-14T10:00:00Z"),
    updatedAt: new Date("2026-05-15T11:00:00Z"),
    platform: { slug: "risk-calc", name: "Risk Calc" },
    author: { name: "Marcus T." },
    feedbackLabels: [],
    comments: [],
    votes: [],
  };
}

function setHappyMeMocks() {
  userFindUnique.mockResolvedValue({ name: "Alice", role: "USER" });
  statsFindUnique.mockResolvedValue({ totalPoints: 1234, userId: USER_A });
  statsCount.mockResolvedValue(2);
  badgeFindMany.mockResolvedValue([
    { badgeKey: "first-feedback", earnedAt: new Date("2026-05-10T10:00:00Z") },
  ]);
  fbCount.mockResolvedValueOnce(4);
  voteCount.mockResolvedValueOnce(7);
  watcherCount.mockResolvedValueOnce(3);
  commentFindMany.mockResolvedValueOnce([
    { feedbackId: "fbk_b_0" },
    { feedbackId: "fbk_a_2" },
  ]);
  fbFindMany.mockResolvedValueOnce([
    {
      id: "fbk_a_0",
      title: "Authored item",
      description: "desc",
      type: "FEATURE",
      status: "NEW",
      voteScore: 3,
      createdAt: new Date("2026-05-10T10:00:00Z"),
      updatedAt: new Date("2026-05-15T10:00:00Z"),
      platform: { slug: "risk-calc", name: "Risk Calc" },
      author: { name: "Alice" },
      feedbackLabels: [],
      comments: [],
      votes: [],
    },
  ]);
  voteFindMany.mockResolvedValueOnce([
    {
      id: "v1",
      userId: USER_A,
      value: 1,
      createdAt: new Date("2026-05-15T11:00:00Z"),
      feedback: {
        id: "fbk_b_0",
        title: "Voted item",
        description: "desc",
        type: "BUG",
        status: "PLANNED",
        voteScore: 8,
        createdAt: new Date("2026-05-09T10:00:00Z"),
        updatedAt: new Date("2026-05-14T10:00:00Z"),
        platform: { slug: "risk-calc", name: "Risk Calc" },
        author: { name: "Bob" },
        feedbackLabels: [],
        comments: [],
        votes: [],
      },
    },
  ]);
  watcherFindMany.mockResolvedValueOnce([
    {
      id: "w1",
      userId: USER_A,
      createdAt: new Date("2026-05-15T11:30:00Z"),
      feedback: {
        id: "fbk_w_0",
        title: "Watched item",
        description: "desc",
        type: "BUG",
        status: "NEW",
        voteScore: 1,
        createdAt: new Date("2026-05-08T10:00:00Z"),
        updatedAt: new Date("2026-05-12T10:00:00Z"),
        platform: { slug: "risk-calc", name: "Risk Calc" },
        author: { name: "Marcus" },
        feedbackLabels: [],
        comments: [],
        votes: [],
      },
    },
  ]);
  commentFindMany.mockResolvedValueOnce([
    { feedbackId: "fbk_b_0", createdAt: new Date("2026-05-15T11:00:00Z") },
  ]);
  fbFindMany.mockResolvedValueOnce([
    {
      id: "fbk_b_0",
      title: "Voted item",
      description: "desc",
      type: "BUG",
      status: "PLANNED",
      voteScore: 8,
      createdAt: new Date("2026-05-09T10:00:00Z"),
      updatedAt: new Date("2026-05-14T10:00:00Z"),
      platform: { slug: "risk-calc", name: "Risk Calc" },
      author: { name: "Bob" },
      feedbackLabels: [],
      comments: [],
      votes: [],
    },
  ]);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(FIXTURE_NOW);
  fbFindUnique.mockReset();
  fbFindMany.mockReset();
  fbCount.mockReset();
  platFindUnique.mockReset();
  userFindUnique.mockReset();
  statsFindUnique.mockReset();
  statsCount.mockReset();
  badgeFindMany.mockReset();
  voteFindMany.mockReset();
  voteCount.mockReset();
  watcherFindMany.mockReset();
  watcherCount.mockReset();
  commentFindMany.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("resources catalogue", () => {
  it("exposes exactly three resources", () => {
    const all = getAllResources();
    expect(all).toHaveLength(3);
    expect(all.map((r) => r.name)).toEqual(["feedback", "platform", "me"]);
  });

  it("declares URI templates and text/markdown mime", () => {
    const all = getAllResources();
    expect(all.map((r) => r.uriTemplate)).toEqual([
      "pulse://feedback/{id}",
      "pulse://platforms/{slug}",
      "pulse://me",
    ]);
    for (const r of all) {
      expect(r.mimeType).toBe("text/markdown");
      expect(r.scope).toBe("feedback:read");
      expect(r.description.length).toBeGreaterThan(40);
    }
  });

  it("marks pulse://me as fixed (non-template) and the others as templates", () => {
    const all = getAllResources();
    const byName = Object.fromEntries(all.map((r) => [r.name, r]));
    expect(byName.feedback.isTemplate).toBe(true);
    expect(byName.platform.isTemplate).toBe(true);
    expect(byName.me.isTemplate).toBe(false);
  });

  it("exposes Zod params schemas only for templated resources", () => {
    expect(resources.feedback.paramsSchema).toBeDefined();
    expect(resources.platform.paramsSchema).toBeDefined();
    expect(resources.me.paramsSchema).toBeUndefined();
  });
});

describe("pulse://feedback/{id}", () => {
  it("returns the formatted Markdown card with the canonical URI", async () => {
    fbFindUnique.mockResolvedValue(sampleFeedbackRow);

    const out = await resources.feedback.read({ id: "fbk_a1b2c3" }, ctx);

    expect(out).toHaveLength(1);
    expect(out[0].uri).toBe("pulse://feedback/fbk_a1b2c3");
    expect(out[0].mimeType).toBe("text/markdown");
    expect(out[0].text).toMatch(/Dashboard charts flicker/);
    expect(out[0].text).toContain(`${BASE_URL}/feedback/fbk_a1b2c3`);
    expect(out[0].text).not.toMatch(EMAIL_RE);
  });

  it("throws not_found when the feedback is missing", async () => {
    fbFindUnique.mockResolvedValue(null);

    await expect(
      resources.feedback.read({ id: "missing" }, ctx),
    ).rejects.toBeInstanceOf(McpToolError);

    fbFindUnique.mockResolvedValue(null);
    await expect(
      resources.feedback.read({ id: "missing" }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "not_found" },
    });
  });

  it("rejects empty ids at the schema layer", () => {
    expect(() =>
      resources.feedback.paramsSchema!.parse({ id: "" }),
    ).toThrow();
  });
});

describe("pulse://platforms/{slug}", () => {
  it("returns Markdown overview with name, status, counts, and recent items", async () => {
    platFindUnique.mockResolvedValue(samplePlatform);
    fbCount.mockResolvedValue(47);
    fbFindMany.mockResolvedValue([
      platformFeedbackRow("fbk_001", "Recent A"),
      platformFeedbackRow("fbk_002", "Recent B"),
    ]);

    const out = await resources.platform.read({ slug: "risk-calc" }, ctx);

    expect(out).toHaveLength(1);
    expect(out[0].uri).toBe("pulse://platforms/risk-calc");
    expect(out[0].mimeType).toBe("text/markdown");
    expect(out[0].text).toContain("Risk Calc");
    expect(out[0].text).toContain(`${BASE_URL}/platforms/risk-calc`);
    expect(out[0].text).toContain("184");
    expect(out[0].text).toContain("47");
    expect(out[0].text).toContain("Recent A");
    expect(out[0].text).toContain("Recent B");
    expect(out[0].text).toMatch(/Operational/i);
    expect(out[0].text).not.toMatch(EMAIL_RE);
  });

  it("limits recent feedback to 5 items", async () => {
    platFindUnique.mockResolvedValue(samplePlatform);
    fbCount.mockResolvedValue(0);
    fbFindMany.mockResolvedValue([]);

    await resources.platform.read({ slug: "risk-calc" }, ctx);

    const fbCall = fbFindMany.mock.calls[0]?.[0] as { take: number };
    expect(fbCall.take).toBe(5);
  });

  it("counts open feedback by excluding terminal statuses", async () => {
    platFindUnique.mockResolvedValue(samplePlatform);
    fbCount.mockResolvedValue(0);
    fbFindMany.mockResolvedValue([]);

    await resources.platform.read({ slug: "risk-calc" }, ctx);

    const countCall = fbCount.mock.calls[0]?.[0] as {
      where: { status: { notIn: string[] } };
    };
    expect(countCall.where.status.notIn).toEqual([
      "COMPLETED",
      "DECLINED",
      "FIXED",
      "SHIPPED",
      "NOT_A_BUG",
    ]);
  });

  it("throws not_found when the slug does not exist", async () => {
    platFindUnique.mockResolvedValue(null);

    await expect(
      resources.platform.read({ slug: "ghost" }, ctx),
    ).rejects.toBeInstanceOf(McpToolError);

    platFindUnique.mockResolvedValue(null);
    await expect(
      resources.platform.read({ slug: "ghost" }, ctx),
    ).rejects.toMatchObject({ payload: { code: "not_found" } });
  });
});

describe("pulse://me", () => {
  it("returns the calling user's profile with counts and recent items only", async () => {
    setHappyMeMocks();

    const out = await resources.me.read({}, ctx);

    expect(out).toHaveLength(1);
    expect(out[0].uri).toBe("pulse://me");
    expect(out[0].mimeType).toBe("text/markdown");
    expect(out[0].text).toContain("Alice");
    expect(out[0].text).toContain("USER");
    expect(out[0].text).toContain("1,234 points");
    expect(out[0].text).toContain("Rank #3");
    expect(out[0].text).toContain("first-feedback");
    expect(out[0].text).toContain("**4** authored");
    expect(out[0].text).toContain("**7** voted");
    expect(out[0].text).toContain("**3** watching");
    expect(out[0].text).toContain("**2** commented");
    expect(out[0].text).toContain("Authored item");
    expect(out[0].text).toContain("Voted item");
    expect(out[0].text).toContain("Watched item");
    expect(out[0].text).not.toMatch(EMAIL_RE);
  });

  it("scopes every Prisma query to the calling user's id", async () => {
    setHappyMeMocks();

    await resources.me.read({}, ctx);

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: USER_A },
      select: { name: true, role: true },
    });

    const calls: Array<{ where?: { userId?: string; authorId?: string } }> = [
      ...statsFindUnique.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...badgeFindMany.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...voteFindMany.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...voteCount.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...watcherFindMany.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...watcherCount.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
      ...commentFindMany.mock.calls.map((c) => c[0] as { where?: { userId?: string } }),
    ];
    for (const call of calls) {
      const userId = call.where?.userId;
      if (userId !== undefined) expect(userId).toBe(USER_A);
    }

    const fbCalls = fbFindMany.mock.calls.map((c) => c[0] as { where?: { authorId?: string } });
    for (const call of fbCalls) {
      const authorId = call.where?.authorId;
      if (authorId !== undefined) expect(authorId).toBe(USER_A);
    }

    const fbCountCall = fbCount.mock.calls[0]?.[0] as { where?: { authorId?: string } };
    if (fbCountCall?.where?.authorId !== undefined) {
      expect(fbCountCall.where.authorId).toBe(USER_A);
    }

    expect(userFindUnique).not.toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: USER_B }) }),
    );
  });

  it("ignores any params on the URI (URI is fixed)", async () => {
    setHappyMeMocks();

    const out = await resources.me.read(
      { userId: USER_B } as unknown as Record<string, never>,
      ctx,
    );

    expect(out[0].text).toContain("Alice");
    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: USER_A },
      select: { name: true, role: true },
    });
  });

  it("uses limit=3 for each recent activity slice", async () => {
    setHappyMeMocks();

    await resources.me.read({}, ctx);

    const authoredCall = fbFindMany.mock.calls[0]?.[0] as { take: number };
    const votedCall = voteFindMany.mock.calls[0]?.[0] as { take: number };
    const watchingCall = watcherFindMany.mock.calls[0]?.[0] as { take: number };
    const commentedDistinctRecentCall = commentFindMany.mock.calls[1]?.[0] as { take: number };
    expect(authoredCall.take).toBe(3);
    expect(votedCall.take).toBe(3);
    expect(watchingCall.take).toBe(3);
    expect(commentedDistinctRecentCall.take).toBe(3);
  });

  it("renders an empty state when the user has no activity or stats", async () => {
    userFindUnique.mockResolvedValue({ name: "Quiet User", role: "USER" });
    statsFindUnique.mockResolvedValue(null);
    badgeFindMany.mockResolvedValue([]);
    fbCount.mockResolvedValueOnce(0);
    voteCount.mockResolvedValueOnce(0);
    watcherCount.mockResolvedValueOnce(0);
    commentFindMany.mockResolvedValueOnce([]);
    fbFindMany.mockResolvedValueOnce([]);
    voteFindMany.mockResolvedValueOnce([]);
    watcherFindMany.mockResolvedValueOnce([]);
    commentFindMany.mockResolvedValueOnce([]);

    const out = await resources.me.read({}, ctx);

    expect(out[0].text).toContain("Quiet User");
    expect(out[0].text).toMatch(/No points yet/);
    expect(out[0].text).toMatch(/No feedback yet\./);
    expect(out[0].text).toMatch(/No votes cast yet\./);
    expect(out[0].text).toMatch(/Not watching anything yet\./);
    expect(out[0].text).toMatch(/No comments yet\./);
    expect(statsCount).not.toHaveBeenCalled();
  });

  it("throws not_found if the user row vanished", async () => {
    userFindUnique.mockResolvedValue(null);
    statsFindUnique.mockResolvedValue(null);
    badgeFindMany.mockResolvedValue([]);
    fbCount.mockResolvedValueOnce(0);
    voteCount.mockResolvedValueOnce(0);
    watcherCount.mockResolvedValueOnce(0);
    commentFindMany.mockResolvedValueOnce([]);
    fbFindMany.mockResolvedValueOnce([]);
    voteFindMany.mockResolvedValueOnce([]);
    watcherFindMany.mockResolvedValueOnce([]);
    commentFindMany.mockResolvedValueOnce([]);

    await expect(resources.me.read({}, ctx)).rejects.toBeInstanceOf(McpToolError);
  });
});
