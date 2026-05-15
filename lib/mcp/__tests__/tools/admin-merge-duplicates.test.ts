import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedbackStatus, NotificationType } from "@prisma/client";

type StoredFeedback = {
  id: string;
  title: string;
  status: FeedbackStatus;
  voteScore: number;
  duplicateOfId: string | null;
  authorId: string;
  resolvedAt: Date | null;
};
type StoredVote = { userId: string; feedbackId: string; value: number };
type StoredComment = {
  id: string;
  feedbackId: string;
  userId: string;
  content: string;
  isOfficial: boolean;
};
type StoredNotification = {
  userId: string;
  feedbackId: string;
  type: NotificationType;
  statusFrom: FeedbackStatus | null;
  statusTo: FeedbackStatus | null;
};

const stores = vi.hoisted(() => ({
  feedback: new Map<string, StoredFeedback>(),
  votes: [] as StoredVote[],
  comments: [] as StoredComment[],
  notifications: [] as StoredNotification[],
  users: new Map<string, { id: string; role: "ADMIN" | "USER" }>(),
  nextId: { value: 1 },
  feedbackUpdateThrowOnId: { value: null as string | null },
}));

vi.mock("@/lib/db", () => {
  const tx = {
    vote: {
      findMany: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { feedbackId: string };
          select?: Record<string, true>;
        }) => {
          const matches = stores.votes.filter(
            (v) => v.feedbackId === where.feedbackId,
          );
          if (select && !("value" in select)) {
            return matches.map((v) => ({ userId: v.userId }));
          }
          return matches.map((v) => ({ userId: v.userId, value: v.value }));
        },
      ),
      createMany: vi.fn(
        async ({
          data,
        }: {
          data: Array<{ userId: string; feedbackId: string; value: number }>;
        }) => {
          for (const v of data) {
            const existing = stores.votes.find(
              (e) =>
                e.userId === v.userId && e.feedbackId === v.feedbackId,
            );
            if (existing) {
              throw new Error(
                "unique_constraint_violation: vote.userId_feedbackId",
              );
            }
            stores.votes.push({ ...v });
          }
          return { count: data.length };
        },
      ),
      count: vi.fn(
        async ({
          where,
        }: {
          where: { feedbackId: string; value: number };
        }) =>
          stores.votes.filter(
            (v) =>
              v.feedbackId === where.feedbackId && v.value === where.value,
          ).length,
      ),
    },
    feedback: {
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<StoredFeedback>;
        }) => {
          if (stores.feedbackUpdateThrowOnId.value === where.id) {
            throw new Error("simulated mid-transaction failure");
          }
          const existing = stores.feedback.get(where.id);
          if (!existing) throw new Error("not_found_in_mock");
          const next = { ...existing, ...data };
          stores.feedback.set(where.id, next);
          return next;
        },
      ),
    },
    comment: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            feedbackId: string;
            userId: string;
            content: string;
            isOfficial: boolean;
          };
        }) => {
          const id = `cmt_${stores.nextId.value++}`;
          stores.comments.push({ id, ...data });
          return { id };
        },
      ),
    },
    notification: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            userId: string;
            feedbackId: string;
            type: NotificationType;
            statusFrom?: FeedbackStatus | null;
            statusTo?: FeedbackStatus | null;
          };
        }) => {
          const row = {
            userId: data.userId,
            feedbackId: data.feedbackId,
            type: data.type,
            statusFrom: data.statusFrom ?? null,
            statusTo: data.statusTo ?? null,
          };
          stores.notifications.push(row);
          return { id: `ntf_${stores.nextId.value++}` };
        },
      ),
    },
  };

  return {
    prisma: {
      feedback: {
        findUnique: vi.fn(
          async ({
            where,
            select: _select,
          }: {
            where: { id: string };
            select?: Record<string, true>;
          }) => {
            const fb = stores.feedback.get(where.id);
            if (!fb) return null;
            return {
              id: fb.id,
              title: fb.title,
              status: fb.status,
              voteScore: fb.voteScore,
              duplicateOfId: fb.duplicateOfId,
              authorId: fb.authorId,
            };
          },
        ),
      },
      user: {
        findUnique: vi.fn(
          async ({ where }: { where: { id: string } }) => {
            const u = stores.users.get(where.id);
            return u ?? null;
          },
        ),
      },
      $transaction: vi.fn(async (fn: (txClient: typeof tx) => unknown) => {
        const snapshotFeedback = new Map(
          Array.from(stores.feedback.entries()).map(([k, v]) => [
            k,
            { ...v },
          ]),
        );
        const snapshotVotes = stores.votes.map((v) => ({ ...v }));
        const snapshotComments = stores.comments.map((c) => ({ ...c }));
        const snapshotNotifications = stores.notifications.map((n) => ({
          ...n,
        }));
        try {
          return await fn(tx);
        } catch (err) {
          stores.feedback = snapshotFeedback;
          stores.votes = snapshotVotes;
          stores.comments = snapshotComments;
          stores.notifications = snapshotNotifications;
          throw err;
        }
      }),
    },
  };
});

import { prisma } from "@/lib/db";
import { McpToolError } from "@/lib/mcp/errors";
import {
  definition,
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/admin-merge-duplicates";

const ADMIN_ID = "usr_admin";
const NON_ADMIN_ID = "usr_normal";
const A_AUTHOR_ID = "usr_a_author";
const B_AUTHOR_ID = "usr_b_author";
const A_ID = "fbk_canonical";
const B_ID = "fbk_duplicate";
const A_TITLE = "Charts flicker on first load";
const B_TITLE = "Dashboard charts blink when opening";

function seedFeedback(
  id: string,
  overrides: Partial<StoredFeedback> = {},
): StoredFeedback {
  const fb: StoredFeedback = {
    id,
    title: overrides.title ?? `Feedback ${id}`,
    status: overrides.status ?? "NEW",
    voteScore: overrides.voteScore ?? 0,
    duplicateOfId: overrides.duplicateOfId ?? null,
    authorId: overrides.authorId ?? "usr_other",
    resolvedAt: overrides.resolvedAt ?? null,
  };
  stores.feedback.set(id, fb);
  return fb;
}

function seedVote(userId: string, feedbackId: string) {
  stores.votes.push({ userId, feedbackId, value: 1 });
}

function seedAdmin(id = ADMIN_ID) {
  stores.users.set(id, { id, role: "ADMIN" });
}

function seedNonAdmin(id = NON_ADMIN_ID) {
  stores.users.set(id, { id, role: "USER" });
}

const ctx = { userId: ADMIN_ID };

beforeEach(() => {
  stores.feedback.clear();
  stores.votes.length = 0;
  stores.comments.length = 0;
  stores.notifications.length = 0;
  stores.users.clear();
  stores.nextId.value = 1;
  stores.feedbackUpdateThrowOnId.value = null;
  vi.mocked(prisma.feedback.findUnique).mockClear();
  vi.mocked(prisma.user.findUnique).mockClear();
  vi.mocked(prisma.$transaction).mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("feedback_center_merge_duplicates metadata", () => {
  it("exports the canonical name", () => {
    expect(name).toBe("feedback_center_merge_duplicates");
    expect(definition.name).toBe("feedback_center_merge_duplicates");
  });

  it("description names the admin gate, non-destructive guarantee, and irreversibility", () => {
    expect(description).toMatch(/Admin only/i);
    expect(description).toMatch(/duplicate/i);
    expect(description).toMatch(/Comments and watchers stay/i);
    expect(description).toMatch(/NOT REVERSIBLE/i);
  });
});

describe("feedback_center_merge_duplicates input schema", () => {
  it("accepts a minimal valid payload", () => {
    expect(
      inputSchema.parse({ primaryId: A_ID, duplicateId: B_ID }),
    ).toMatchObject({ primaryId: A_ID, duplicateId: B_ID });
  });

  it("accepts an optional note", () => {
    expect(
      inputSchema.parse({
        primaryId: A_ID,
        duplicateId: B_ID,
        note: "merging because both reference dashboard chart flicker",
      }),
    ).toMatchObject({ note: expect.any(String) });
  });

  it("rejects when primaryId === duplicateId at Zod refine", () => {
    const result = inputSchema.safeParse({
      primaryId: A_ID,
      duplicateId: A_ID,
    });
    expect(result.success).toBe(false);
  });

  it("rejects unknown fields (strict)", () => {
    expect(
      inputSchema.safeParse({
        primaryId: A_ID,
        duplicateId: B_ID,
        userId: "spoof",
      }).success,
    ).toBe(false);
  });

  it("rejects note longer than 2000 chars", () => {
    expect(
      inputSchema.safeParse({
        primaryId: A_ID,
        duplicateId: B_ID,
        note: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("rejects empty primaryId", () => {
    expect(
      inputSchema.safeParse({ primaryId: "", duplicateId: B_ID }).success,
    ).toBe(false);
  });
});

describe("feedback_center_merge_duplicates handler — happy path", () => {
  it("dedupes votes, recomputes A's score, declines B, and notifies B's author", async () => {
    seedAdmin();
    seedFeedback(A_ID, {
      title: A_TITLE,
      authorId: A_AUTHOR_ID,
      voteScore: 5,
    });
    seedFeedback(B_ID, {
      title: B_TITLE,
      authorId: B_AUTHOR_ID,
      voteScore: 4,
    });
    for (const u of ["U1", "U2", "U3", "U4", "U5"]) seedVote(u, A_ID);
    for (const u of ["U3", "U4", "U5", "U6"]) seedVote(u, B_ID);

    const result = await handler(
      { primaryId: A_ID, duplicateId: B_ID },
      ctx,
    );

    expect(result.structuredContent).toMatchObject({
      primaryId: A_ID,
      duplicateId: B_ID,
      primaryVoteScore: 6,
      votesMigrated: 1,
      votesSkippedDueToConflict: 3,
      notificationsSent: 1,
    });
    expect(result.structuredContent.officialCommentId).toBeUndefined();

    const aVoters = stores.votes
      .filter((v) => v.feedbackId === A_ID)
      .map((v) => v.userId)
      .sort();
    expect(aVoters).toEqual(["U1", "U2", "U3", "U4", "U5", "U6"]);

    const bVotersAfter = stores.votes
      .filter((v) => v.feedbackId === B_ID)
      .map((v) => v.userId)
      .sort();
    expect(bVotersAfter).toEqual(["U3", "U4", "U5", "U6"]);

    const a = stores.feedback.get(A_ID)!;
    const b = stores.feedback.get(B_ID)!;
    expect(a.voteScore).toBe(6);
    expect(b.status).toBe("DECLINED");
    expect(b.duplicateOfId).toBe(A_ID);
    expect(b.resolvedAt).toBeInstanceOf(Date);

    expect(stores.notifications).toHaveLength(1);
    expect(stores.notifications[0]).toMatchObject({
      userId: B_AUTHOR_ID,
      feedbackId: B_ID,
      type: "STATUS_CHANGE",
      statusFrom: "NEW",
      statusTo: "DECLINED",
    });

    expect(result.content[0].text).toMatch(/Merged/);
    expect(result.content[0].text).toContain(B_TITLE);
    expect(result.content[0].text).toContain(A_TITLE);
    expect(result.content[0].text).toContain("vote score: 6");
    expect(result.content[0].text).toContain("1 vote migrated");
    expect(result.content[0].text).toContain("3 skipped");
  });

  it("posts an official comment on B when note is provided", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { authorId: B_AUTHOR_ID });

    const note =
      "Merging — same root cause as the canonical issue. Tracking on A.";
    const result = await handler(
      { primaryId: A_ID, duplicateId: B_ID, note },
      ctx,
    );

    expect(stores.comments).toHaveLength(1);
    expect(stores.comments[0]).toMatchObject({
      feedbackId: B_ID,
      userId: ADMIN_ID,
      content: note,
      isOfficial: true,
    });
    expect(result.structuredContent.officialCommentId).toBe(
      stores.comments[0].id,
    );
  });

  it("does not post a comment for an empty/whitespace-only note", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { authorId: B_AUTHOR_ID });

    await handler(
      { primaryId: A_ID, duplicateId: B_ID, note: "   " },
      ctx,
    );
    expect(stores.comments).toHaveLength(0);
  });

  it("skips self-notification when admin authored B", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { authorId: ADMIN_ID });

    const result = await handler(
      { primaryId: A_ID, duplicateId: B_ID },
      ctx,
    );

    expect(stores.notifications).toHaveLength(0);
    expect(result.structuredContent.notificationsSent).toBe(0);
  });

  it("does NOT migrate watchers or comments (only votes)", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { authorId: B_AUTHOR_ID });
    stores.comments.push({
      id: "cmt_pre_existing",
      feedbackId: B_ID,
      userId: "usr_random",
      content: "i hit this too",
      isOfficial: false,
    });

    await handler({ primaryId: A_ID, duplicateId: B_ID }, ctx);

    const bComments = stores.comments.filter((c) => c.feedbackId === B_ID);
    expect(bComments).toHaveLength(1);
    expect(bComments[0].id).toBe("cmt_pre_existing");
  });
});

describe("feedback_center_merge_duplicates handler — rejections", () => {
  it("returns admin_required when caller's live role is USER", async () => {
    seedNonAdmin(ADMIN_ID);
    seedFeedback(A_ID);
    seedFeedback(B_ID);

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "admin_required" },
    });
  });

  it("returns admin_required when caller is missing entirely", async () => {
    seedFeedback(A_ID);
    seedFeedback(B_ID);

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "admin_required" },
    });
  });

  it("rejects self-merge at the Zod layer (validation_failed)", async () => {
    seedAdmin();
    await expect(
      handler({ primaryId: A_ID, duplicateId: A_ID }, ctx),
    ).rejects.toBeInstanceOf(Error);
  });

  it("returns not_found when primary is missing", async () => {
    seedAdmin();
    seedFeedback(B_ID);

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({ payload: { code: "not_found" } });
  });

  it("returns not_found when duplicate is missing", async () => {
    seedAdmin();
    seedFeedback(A_ID);

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({ payload: { code: "not_found" } });
  });

  it("returns validation_failed when B is already declined as a duplicate", async () => {
    seedAdmin();
    seedFeedback(A_ID);
    seedFeedback(B_ID, {
      status: "DECLINED",
      duplicateOfId: "fbk_some_other_canonical",
    });

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "validation_failed" },
    });
  });

  it("returns validation_failed when A is itself declined as a duplicate", async () => {
    seedAdmin();
    seedFeedback(A_ID, {
      status: "DECLINED",
      duplicateOfId: "fbk_some_canonical_above_a",
    });
    seedFeedback(B_ID);

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toMatchObject({
      payload: { code: "validation_failed" },
    });
  });
});

describe("feedback_center_merge_duplicates handler — atomicity", () => {
  it("rolls back vote migration when the B status update throws mid-transaction", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID, voteScore: 1 });
    seedFeedback(B_ID, { authorId: B_AUTHOR_ID, voteScore: 1 });
    seedVote("U1", A_ID);
    seedVote("U2", B_ID);

    stores.feedbackUpdateThrowOnId.value = B_ID;

    await expect(
      handler({ primaryId: A_ID, duplicateId: B_ID }, ctx),
    ).rejects.toThrow();

    const a = stores.feedback.get(A_ID)!;
    const b = stores.feedback.get(B_ID)!;
    expect(a.voteScore).toBe(1);
    expect(a.duplicateOfId).toBeNull();
    expect(a.status).toBe("NEW");
    expect(b.status).toBe("NEW");
    expect(b.duplicateOfId).toBeNull();

    const aVoters = stores.votes
      .filter((v) => v.feedbackId === A_ID)
      .map((v) => v.userId);
    expect(aVoters).toEqual(["U1"]);

    const bVoters = stores.votes
      .filter((v) => v.feedbackId === B_ID)
      .map((v) => v.userId);
    expect(bVoters).toEqual(["U2"]);

    expect(stores.notifications).toHaveLength(0);
    expect(stores.comments).toHaveLength(0);
  });
});

describe("feedback_center_merge_duplicates handler — text formatting", () => {
  it("singular vs plural vote counts", async () => {
    seedAdmin();
    seedFeedback(A_ID, { title: A_TITLE, authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { title: B_TITLE, authorId: B_AUTHOR_ID });
    seedVote("U1", B_ID);

    const result = await handler(
      { primaryId: A_ID, duplicateId: B_ID },
      ctx,
    );
    expect(result.content[0].text).toContain("1 vote migrated");
    expect(result.content[0].text).not.toContain("skipped");
  });

  it("plural form for multiple migrated votes", async () => {
    seedAdmin();
    seedFeedback(A_ID, { authorId: A_AUTHOR_ID });
    seedFeedback(B_ID, { authorId: B_AUTHOR_ID });
    for (const u of ["U1", "U2", "U3"]) seedVote(u, B_ID);

    const result = await handler(
      { primaryId: A_ID, duplicateId: B_ID },
      ctx,
    );
    expect(result.content[0].text).toContain("3 votes migrated");
  });
});
