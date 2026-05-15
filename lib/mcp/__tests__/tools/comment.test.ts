import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  commentCreate: vi.fn(),
  screenshotCreateMany: vi.fn(),
  notificationCreateMany: vi.fn(),
  feedbackWatcherFindMany: vi.fn(),
  userStatsFindUnique: vi.fn(),
  userStatsUpsert: vi.fn(),
  userStatsUpdate: vi.fn(),
  userBadgeFindMany: vi.fn(),
  userBadgeCreateMany: vi.fn(),
  voteCount: vi.fn(),
  commentCount: vi.fn(),
  feedbackCount: vi.fn(),
  releaseReadCount: vi.fn(),
  feedbackFindUnique: vi.fn(),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
}));

vi.mock("@/lib/db", () => {
  const tx = {
    comment: { create: mocks.commentCreate, count: mocks.commentCount },
    screenshot: { createMany: mocks.screenshotCreateMany },
    notification: { createMany: mocks.notificationCreateMany },
    feedbackWatcher: { findMany: mocks.feedbackWatcherFindMany },
    userStats: {
      findUnique: mocks.userStatsFindUnique,
      upsert: mocks.userStatsUpsert,
      update: mocks.userStatsUpdate,
    },
    userBadge: {
      findMany: mocks.userBadgeFindMany,
      createMany: mocks.userBadgeCreateMany,
    },
    vote: { count: mocks.voteCount },
    feedback: {
      count: mocks.feedbackCount,
      findUnique: mocks.feedbackFindUnique,
    },
    releaseRead: { count: mocks.releaseReadCount },
  };
  return {
    prisma: {
      ...tx,
      user: { findUnique: mocks.userFindUnique, findMany: mocks.userFindMany },
      $transaction: vi.fn((fn) => fn(tx)),
    },
  };
});

import { prisma } from "@/lib/db";
import { McpToolError } from "@/lib/mcp/errors";
import {
  comment,
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/comment";

const {
  commentCreate,
  screenshotCreateMany,
  notificationCreateMany,
  feedbackWatcherFindMany,
  userStatsFindUnique,
  userStatsUpsert,
  userStatsUpdate,
  userBadgeFindMany,
  userBadgeCreateMany,
  voteCount,
  commentCount,
  feedbackCount,
  releaseReadCount,
  feedbackFindUnique,
  userFindUnique,
  userFindMany,
} = mocks;

const SELF_USER_ID = "usr_self";
const ADMIN_USER_ID = "usr_admin";
const FEEDBACK_ID = "fbk_target";
const FEEDBACK_TITLE = "Charts flicker on first load";
const FEEDBACK_AUTHOR_ID = "usr_author";

function resetMocks() {
  commentCreate.mockReset();
  screenshotCreateMany.mockReset();
  notificationCreateMany.mockReset();
  feedbackWatcherFindMany.mockReset();
  userStatsFindUnique.mockReset();
  userStatsUpsert.mockReset();
  userStatsUpdate.mockReset();
  userBadgeFindMany.mockReset();
  userBadgeCreateMany.mockReset();
  voteCount.mockReset();
  commentCount.mockReset();
  feedbackCount.mockReset();
  releaseReadCount.mockReset();
  feedbackFindUnique.mockReset();
  userFindUnique.mockReset();
  userFindMany.mockReset();
}

function seedHappyPath(opts: { role: "USER" | "ADMIN" } = { role: "USER" }) {
  userFindUnique.mockResolvedValue({ role: opts.role });
  feedbackFindUnique.mockResolvedValue({
    authorId: FEEDBACK_AUTHOR_ID,
    title: FEEDBACK_TITLE,
  });
  commentCreate.mockResolvedValue({ id: "cmt_new" });
  feedbackWatcherFindMany.mockResolvedValue([]);
  notificationCreateMany.mockResolvedValue({ count: 0 });
  userStatsFindUnique.mockResolvedValue({
    totalPoints: 0,
    voteCount: 0,
    commentCount: 0,
    ideaCount: 0,
    successCount: 0,
    releaseReadCount: 0,
  });
  userStatsUpsert.mockResolvedValue({
    totalPoints: 0,
    voteCount: 0,
    commentCount: 0,
    ideaCount: 0,
    successCount: 0,
    releaseReadCount: 0,
  });
  userStatsUpdate.mockResolvedValue({
    totalPoints: 3,
    voteCount: 0,
    commentCount: 1,
    ideaCount: 0,
    successCount: 0,
    releaseReadCount: 0,
  });
  userBadgeFindMany.mockResolvedValue([]);
  userBadgeCreateMany.mockResolvedValue({ count: 0 });
}

beforeEach(() => {
  resetMocks();
});

describe("feedback_center_comment metadata", () => {
  it("exports the canonical name", () => {
    expect(name).toBe("feedback_center_comment");
    expect(comment.name).toBe("feedback_center_comment");
  });

  it("description references the 4000 char cap, mention cap, and admin gate", () => {
    expect(description).toMatch(/4000/);
    expect(description).toMatch(/20/);
    expect(description).toMatch(/admin/i);
    expect(description).toMatch(/silently/i);
  });
});

describe("feedback_center_comment input schema", () => {
  it("accepts a minimal valid payload", () => {
    expect(
      inputSchema.parse({ feedbackId: FEEDBACK_ID, content: "ok" }),
    ).toMatchObject({ feedbackId: FEEDBACK_ID, content: "ok" });
  });

  it("rejects content over 4000 chars (ZodError)", () => {
    const tooLong = "x".repeat(4001);
    expect(() =>
      inputSchema.parse({ feedbackId: FEEDBACK_ID, content: tooLong }),
    ).toThrow();
  });

  it("rejects more than 20 mention usernames", () => {
    const usernames = Array.from({ length: 21 }, (_, i) => `user${i}`);
    expect(() =>
      inputSchema.parse({
        feedbackId: FEEDBACK_ID,
        content: "ok",
        mentionUsernames: usernames,
      }),
    ).toThrow();
  });

  it("rejects unknown keys (strict mode)", () => {
    expect(() =>
      inputSchema.parse({
        feedbackId: FEEDBACK_ID,
        content: "ok",
        userId: "spoofed",
      }),
    ).toThrow();
  });

  it("does NOT have a screenshots field", () => {
    const result = inputSchema.parse({
      feedbackId: FEEDBACK_ID,
      content: "ok",
    });
    expect(result).not.toHaveProperty("screenshots");
  });
});

describe("feedback_center_comment handler — happy path", () => {
  it("creates a comment, fetches role, and returns success markdown + structured", async () => {
    seedHappyPath({ role: "USER" });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, content: "great work" },
      { userId: SELF_USER_ID },
    );

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: SELF_USER_ID },
      select: { role: true },
    });
    expect(commentCreate).toHaveBeenCalledTimes(1);

    expect(result.structuredContent).toEqual({
      commentId: "cmt_new",
      feedbackId: FEEDBACK_ID,
      notificationsSent: 0,
      isOfficial: false,
    });
    expect(result.content[0].text).toMatch(
      new RegExp(FEEDBACK_TITLE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    );
    expect(result.content[0].text).toMatch(/💬/);
  });

  it("counts notifications across mention + recipient fan-out", async () => {
    seedHappyPath({ role: "USER" });
    feedbackWatcherFindMany.mockResolvedValue([
      { userId: "usr_watcher" },
      { userId: "usr_other" },
    ]);
    userFindMany.mockResolvedValue([{ id: "usr_mentioned" }]);
    notificationCreateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 3 });

    const result = await handler(
      {
        feedbackId: FEEDBACK_ID,
        content: "thanks @maria",
        mentionUsernames: ["maria"],
      },
      { userId: SELF_USER_ID },
    );

    expect(result.structuredContent.notificationsSent).toBe(4);
    expect(result.content[0].text).toMatch(/4 notifications sent/);
  });
});

describe("feedback_center_comment handler — mention resolution", () => {
  it("resolves usernames to user ids via name OR email", async () => {
    seedHappyPath({ role: "USER" });
    userFindMany.mockResolvedValue([{ id: "usr_a" }, { id: "usr_b" }]);

    await handler(
      {
        feedbackId: FEEDBACK_ID,
        content: "hey",
        mentionUsernames: ["alice", "bob@example.com"],
      },
      { userId: SELF_USER_ID },
    );

    const call = userFindMany.mock.calls[0]?.[0] as {
      where: { OR: Array<{ name?: { in: string[] }; email?: { in: string[] } }> };
    };
    expect(call.where.OR).toHaveLength(2);
    expect(call.where.OR[0]).toMatchObject({
      name: { in: ["alice", "bob@example.com"] },
    });
    expect(call.where.OR[1]).toMatchObject({
      email: { in: ["alice", "bob@example.com"] },
    });
  });

  it("removes self-mention from the recipient list before insert", async () => {
    seedHappyPath({ role: "USER" });
    userFindMany.mockResolvedValue([
      { id: SELF_USER_ID },
      { id: "usr_other" },
    ]);

    await handler(
      {
        feedbackId: FEEDBACK_ID,
        content: "hi",
        mentionUsernames: ["self", "other"],
      },
      { userId: SELF_USER_ID },
    );

    const mentionInsert = notificationCreateMany.mock.calls.find(
      (c) =>
        Array.isArray((c[0] as { data: Array<{ type: string }> }).data) &&
        (c[0] as { data: Array<{ type: string }> }).data.every(
          (d) => d.type === "MENTION",
        ),
    );
    expect(mentionInsert).toBeDefined();
    const mentionData = (mentionInsert![0] as { data: Array<{ userId: string }> }).data;
    const ids = mentionData.map((d) => d.userId);
    expect(ids).not.toContain(SELF_USER_ID);
    expect(ids).toContain("usr_other");
  });

  it("silently drops unknown usernames (no error thrown)", async () => {
    seedHappyPath({ role: "USER" });
    userFindMany.mockResolvedValue([]);

    const result = await handler(
      {
        feedbackId: FEEDBACK_ID,
        content: "hi",
        mentionUsernames: ["ghost", "phantom"],
      },
      { userId: SELF_USER_ID },
    );

    expect(result.structuredContent.commentId).toBe("cmt_new");
    expect(notificationCreateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({ type: "MENTION" }),
        ]),
      }),
    );
  });
});

describe("feedback_center_comment handler — isOfficial admin gate", () => {
  it("silently downgrades isOfficial=true for non-admin (DB row stored as false)", async () => {
    seedHappyPath({ role: "USER" });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, content: "ok", isOfficial: true },
      { userId: SELF_USER_ID },
    );

    expect(commentCreate).toHaveBeenCalledTimes(1);
    const createCall = commentCreate.mock.calls[0]?.[0] as {
      data: { isOfficial: boolean };
    };
    expect(createCall.data.isOfficial).toBe(false);
    expect(result.structuredContent.isOfficial).toBe(false);
  });

  it("stores isOfficial=true when caller is ADMIN", async () => {
    seedHappyPath({ role: "ADMIN" });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, content: "official update", isOfficial: true },
      { userId: ADMIN_USER_ID },
    );

    const createCall = commentCreate.mock.calls[0]?.[0] as {
      data: { isOfficial: boolean };
    };
    expect(createCall.data.isOfficial).toBe(true);
    expect(result.structuredContent.isOfficial).toBe(true);
  });

  it("does not throw or surface admin_required for non-admin attempts", async () => {
    seedHappyPath({ role: "USER" });

    await expect(
      handler(
        { feedbackId: FEEDBACK_ID, content: "ok", isOfficial: true },
        { userId: SELF_USER_ID },
      ),
    ).resolves.toMatchObject({
      structuredContent: { isOfficial: false },
    });
  });
});

describe("feedback_center_comment handler — error mapping", () => {
  it("translates feedback_not_found into McpToolError(not_found)", async () => {
    userFindUnique.mockResolvedValue({ role: "USER" });
    feedbackFindUnique.mockResolvedValue(null);

    await expect(
      handler(
        { feedbackId: "fbk_missing", content: "ok" },
        { userId: SELF_USER_ID },
      ),
    ).rejects.toBeInstanceOf(McpToolError);

    await expect(
      handler(
        { feedbackId: "fbk_missing", content: "ok" },
        { userId: SELF_USER_ID },
      ),
    ).rejects.toMatchObject({
      payload: {
        code: "not_found",
        next_action: expect.stringMatching(/feedback_center_search_feedback/),
      },
    });
  });

  it("never inserts a screenshot row (MCP tool does not accept screenshots)", async () => {
    seedHappyPath({ role: "USER" });

    await handler(
      { feedbackId: FEEDBACK_ID, content: "no images here" },
      { userId: SELF_USER_ID },
    );

    expect(screenshotCreateMany).not.toHaveBeenCalled();
  });
});

describe("feedback_center_comment handler — security perimeter", () => {
  it("ignores any caller-supplied userId (strict schema)", async () => {
    seedHappyPath({ role: "USER" });

    await expect(
      handler(
        {
          feedbackId: FEEDBACK_ID,
          content: "ok",
          userId: "usr_other_evil",
        } as unknown,
        { userId: SELF_USER_ID },
      ),
    ).rejects.toThrow();
  });

  it("re-fetches role from DB (does not trust caller-provided role)", async () => {
    seedHappyPath({ role: "USER" });

    await handler(
      { feedbackId: FEEDBACK_ID, content: "ok", isOfficial: true },
      { userId: SELF_USER_ID },
    );

    expect(userFindUnique).toHaveBeenCalledWith({
      where: { id: SELF_USER_ID },
      select: { role: true },
    });
  });
});

describe("prisma export shape", () => {
  it("exposes $transaction so the core can run its callback", () => {
    expect(typeof prisma.$transaction).toBe("function");
  });
});
