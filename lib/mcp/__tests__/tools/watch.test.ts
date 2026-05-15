import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type StoredFeedback = { id: string; title: string };
type StoredWatcher = {
  userId: string;
  feedbackId: string;
  createdAt: Date;
};

const feedbackStore = new Map<string, StoredFeedback>();
const watcherStore: StoredWatcher[] = [];

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findUnique: vi.fn(
        async ({
          where,
          select: _select,
        }: {
          where: { id: string };
          select?: Record<string, unknown>;
        }) => {
          const fb = feedbackStore.get(where.id);
          return fb ? { title: fb.title } : null;
        },
      ),
    },
    feedbackWatcher: {
      findUnique: vi.fn(
        async ({
          where,
          select: _select,
        }: {
          where: { userId_feedbackId: { userId: string; feedbackId: string } };
          select?: Record<string, unknown>;
        }) => {
          const key = where.userId_feedbackId;
          const existing = watcherStore.find(
            (w) => w.userId === key.userId && w.feedbackId === key.feedbackId,
          );
          return existing ? { id: `${existing.userId}:${existing.feedbackId}` } : null;
        },
      ),
      upsert: vi.fn(
        async ({
          where,
          create,
        }: {
          where: { userId_feedbackId: { userId: string; feedbackId: string } };
          create: { userId: string; feedbackId: string };
          update: Record<string, unknown>;
          select?: Record<string, unknown>;
        }) => {
          const key = where.userId_feedbackId;
          const existing = watcherStore.find(
            (w) => w.userId === key.userId && w.feedbackId === key.feedbackId,
          );
          if (existing) return { createdAt: existing.createdAt };
          const row: StoredWatcher = {
            userId: create.userId,
            feedbackId: create.feedbackId,
            createdAt: new Date(),
          };
          watcherStore.push(row);
          return { createdAt: row.createdAt };
        },
      ),
      deleteMany: vi.fn(
        async ({
          where,
        }: {
          where: { userId: string; feedbackId: string };
        }) => {
          const before = watcherStore.length;
          for (let i = watcherStore.length - 1; i >= 0; i--) {
            const w = watcherStore[i];
            if (w.userId === where.userId && w.feedbackId === where.feedbackId) {
              watcherStore.splice(i, 1);
            }
          }
          return { count: before - watcherStore.length };
        },
      ),
    },
  },
}));

import { prisma } from "@/lib/db";
import { McpToolError } from "@/lib/mcp/errors";
import {
  inputSchema,
  unwatch,
  unwatchDescription,
  unwatchHandler,
  unwatchName,
  watch,
  watchDescription,
  watchHandler,
  watchName,
} from "@/lib/mcp/tools/watch";

const FEEDBACK_ID = "fbk_w1";
const FEEDBACK_TITLE = "Add multi-select for feedback bulk actions";
const USER_ID = "usr_alice";

const ctx = { userId: USER_ID };

beforeEach(() => {
  feedbackStore.clear();
  watcherStore.length = 0;
  feedbackStore.set(FEEDBACK_ID, { id: FEEDBACK_ID, title: FEEDBACK_TITLE });
  vi.mocked(prisma.feedback.findUnique).mockClear();
  vi.mocked(prisma.feedbackWatcher.findUnique).mockClear();
  vi.mocked(prisma.feedbackWatcher.upsert).mockClear();
  vi.mocked(prisma.feedbackWatcher.deleteMany).mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("watch tool metadata", () => {
  it("exports canonical names", () => {
    expect(watchName).toBe("feedback_center_watch");
    expect(unwatchName).toBe("feedback_center_unwatch");
    expect(watch.name).toBe("feedback_center_watch");
    expect(unwatch.name).toBe("feedback_center_unwatch");
  });

  it("describes idempotent behaviour in both descriptions", () => {
    expect(watchDescription.toLowerCase()).toContain("idempotent");
    expect(unwatchDescription.toLowerCase()).toContain("idempotent");
  });

  it("rejects unknown keys (strict input schema)", () => {
    expect(
      inputSchema.safeParse({ feedbackId: FEEDBACK_ID }).success,
    ).toBe(true);
    expect(
      inputSchema.safeParse({ feedbackId: FEEDBACK_ID, userId: "x" }).success,
    ).toBe(false);
    expect(inputSchema.safeParse({}).success).toBe(false);
    expect(inputSchema.safeParse({ feedbackId: "" }).success).toBe(false);
  });
});

describe("feedback_center_watch handler", () => {
  it("creates a watcher row and reports isNew=true on first watch", async () => {
    const result = await watchHandler({ feedbackId: FEEDBACK_ID }, ctx);

    expect(watcherStore).toHaveLength(1);
    expect(watcherStore[0].userId).toBe(USER_ID);
    expect(watcherStore[0].feedbackId).toBe(FEEDBACK_ID);

    expect(result.structuredContent).toEqual({
      feedbackId: FEEDBACK_ID,
      watching: true,
      isNew: true,
    });
    expect(result.content).toHaveLength(1);
    expect(result.content[0].text).toBe(`🔔 Watching **${FEEDBACK_TITLE}**.`);
  });

  it("is idempotent: a second watch is a no-op with informative message", async () => {
    await watchHandler({ feedbackId: FEEDBACK_ID }, ctx);
    const second = await watchHandler({ feedbackId: FEEDBACK_ID }, ctx);

    expect(watcherStore).toHaveLength(1);
    expect(second.structuredContent).toEqual({
      feedbackId: FEEDBACK_ID,
      watching: true,
      isNew: false,
    });
    expect(second.content[0].text).toBe(
      `🔔 Already watching **${FEEDBACK_TITLE}**.`,
    );
  });

  it("throws not_found when the feedback id does not exist", async () => {
    await expect(
      watchHandler({ feedbackId: "fbk_missing" }, ctx),
    ).rejects.toBeInstanceOf(McpToolError);
    await expect(
      watchHandler({ feedbackId: "fbk_missing" }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "not_found" },
    });
    expect(watcherStore).toHaveLength(0);
  });

  it("rejects unknown input keys at the handler boundary", async () => {
    await expect(
      watchHandler(
        { feedbackId: FEEDBACK_ID, userId: "usr_eve" },
        ctx,
      ),
    ).rejects.toThrow();
  });
});

describe("feedback_center_unwatch handler", () => {
  it("removes an existing watcher and reports wasWatching=true", async () => {
    await watchHandler({ feedbackId: FEEDBACK_ID }, ctx);
    expect(watcherStore).toHaveLength(1);

    const result = await unwatchHandler({ feedbackId: FEEDBACK_ID }, ctx);

    expect(watcherStore).toHaveLength(0);
    expect(result.structuredContent).toEqual({
      feedbackId: FEEDBACK_ID,
      watching: false,
      wasWatching: true,
    });
    expect(result.content[0].text).toBe(
      `🔕 Stopped watching **${FEEDBACK_TITLE}**.`,
    );
  });

  it("is idempotent: unwatching when not watching is a friendly no-op", async () => {
    const result = await unwatchHandler({ feedbackId: FEEDBACK_ID }, ctx);

    expect(watcherStore).toHaveLength(0);
    expect(result.structuredContent).toEqual({
      feedbackId: FEEDBACK_ID,
      watching: false,
      wasWatching: false,
    });
    expect(result.content[0].text).toBe(
      `🔕 Not currently watching **${FEEDBACK_TITLE}**.`,
    );
  });

  it("throws not_found when the feedback id does not exist", async () => {
    await expect(
      unwatchHandler({ feedbackId: "fbk_missing" }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "not_found" },
    });
  });

  it("only deletes the calling user's watcher, not other users'", async () => {
    await watchHandler({ feedbackId: FEEDBACK_ID }, ctx);
    await watchHandler({ feedbackId: FEEDBACK_ID }, { userId: "usr_bob" });
    expect(watcherStore).toHaveLength(2);

    const result = await unwatchHandler({ feedbackId: FEEDBACK_ID }, ctx);

    expect(result.structuredContent.wasWatching).toBe(true);
    expect(watcherStore).toHaveLength(1);
    expect(watcherStore[0].userId).toBe("usr_bob");
  });
});
