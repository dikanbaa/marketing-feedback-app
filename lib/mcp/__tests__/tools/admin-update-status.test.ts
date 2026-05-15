import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedbackStatus, NotificationType } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  feedbackFindUnique: vi.fn(),
  feedbackUpdate: vi.fn(),
  feedbackWatcherFindMany: vi.fn(),
  notificationCreateMany: vi.fn(),
  userFindUnique: vi.fn(),
  addCommentCoreFn: vi.fn(),
}));

vi.mock("@/lib/db", () => {
  const tx = {
    feedback: { update: mocks.feedbackUpdate },
    feedbackWatcher: { findMany: mocks.feedbackWatcherFindMany },
    notification: { createMany: mocks.notificationCreateMany },
  };
  return {
    prisma: {
      feedback: {
        findUnique: mocks.feedbackFindUnique,
        update: mocks.feedbackUpdate,
      },
      feedbackWatcher: { findMany: mocks.feedbackWatcherFindMany },
      notification: { createMany: mocks.notificationCreateMany },
      user: { findUnique: mocks.userFindUnique },
      $transaction: vi.fn((fn) => fn(tx)),
    },
  };
});

vi.mock("@/lib/feedback/comment-core", () => ({
  addCommentCore: mocks.addCommentCoreFn,
}));

import { McpToolError } from "@/lib/mcp/errors";
import {
  definition,
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/admin-update-status";

const ADMIN_ID = "usr_admin";
const FEEDBACK_ID = "fbk_target";
const FEEDBACK_AUTHOR_ID = "usr_author";
const WATCHER_ID = "usr_watcher";
const FEEDBACK_TITLE = "Charts flicker on first load";
const ctx = { userId: ADMIN_ID, baseUrl: "https://pulse.example" };

interface SeedOpts {
  role?: "ADMIN" | "USER";
  initialStatus?: FeedbackStatus;
  watchers?: string[];
  finalStatus?: FeedbackStatus;
}

function seedHappyPath(opts: SeedOpts = {}) {
  const {
    role = "ADMIN",
    initialStatus = "NEW",
    watchers = [WATCHER_ID],
    finalStatus = "IN_PROGRESS",
  } = opts;

  mocks.userFindUnique.mockResolvedValue({ role });

  mocks.feedbackFindUnique.mockImplementation(
    async ({ select }: { select: Record<string, unknown> }) => {
      if (select.platform) {
        return {
          id: FEEDBACK_ID,
          title: FEEDBACK_TITLE,
          description: "users see a flicker",
          type: "BUG",
          status: finalStatus,
          voteScore: 12,
          duplicateOfId: null,
          createdAt: new Date("2026-04-01T00:00:00Z"),
          updatedAt: new Date("2026-05-15T00:00:00Z"),
          platform: { slug: "atlas", name: "Atlas" },
          author: { name: "Avery" },
          feedbackLabels: [],
          comments: [],
          _count: { comments: 0, votes: 12 },
        };
      }
      return {
        id: FEEDBACK_ID,
        status: initialStatus,
        authorId: FEEDBACK_AUTHOR_ID,
      };
    },
  );

  mocks.feedbackUpdate.mockResolvedValue({});
  mocks.feedbackWatcherFindMany.mockResolvedValue(
    watchers.map((id) => ({ userId: id })),
  );
  mocks.notificationCreateMany.mockImplementation(
    async ({
      data,
    }: {
      data: Array<{ userId: string; type: NotificationType }>;
    }) => ({ count: data.length }),
  );

  mocks.addCommentCoreFn.mockResolvedValue({
    commentId: "cmt_admin_note",
    notificationsSent: 0,
    isOfficial: true,
    feedbackTitle: FEEDBACK_TITLE,
  });
}

beforeEach(() => {
  Object.values(mocks).forEach((m) => {
    if (typeof m.mockReset === "function") m.mockReset();
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("feedback_center_update_status metadata", () => {
  it("exports the canonical name", () => {
    expect(name).toBe("feedback_center_update_status");
    expect(definition.name).toBe("feedback_center_update_status");
  });

  it("description flags admin-only and references all 9 statuses", () => {
    expect(description).toMatch(/admin only/i);
    expect(description).toContain("NEW");
    expect(description).toContain("UNDER_REVIEW");
    expect(description).toContain("PLANNED");
    expect(description).toContain("IN_PROGRESS");
    expect(description).toContain("COMPLETED");
    expect(description).toContain("FIXED");
    expect(description).toContain("SHIPPED");
    expect(description).toContain("DECLINED");
    expect(description).toContain("NOT_A_BUG");
    expect(description).toMatch(/feedback:admin/);
  });
});

describe("feedback_center_update_status input schema", () => {
  it("accepts a minimal valid payload", () => {
    expect(
      inputSchema.parse({ feedbackId: FEEDBACK_ID, status: "PLANNED" }),
    ).toMatchObject({ feedbackId: FEEDBACK_ID, status: "PLANNED" });
  });

  it("accepts an optional note up to 2000 chars", () => {
    expect(
      inputSchema.parse({
        feedbackId: FEEDBACK_ID,
        status: "PLANNED",
        note: "x".repeat(2000),
      }),
    ).toMatchObject({ note: "x".repeat(2000) });
  });

  it("rejects a note over 2000 chars", () => {
    expect(() =>
      inputSchema.parse({
        feedbackId: FEEDBACK_ID,
        status: "PLANNED",
        note: "x".repeat(2001),
      }),
    ).toThrow();
  });

  it("rejects an invalid status enum value", () => {
    expect(() =>
      inputSchema.parse({ feedbackId: FEEDBACK_ID, status: "FAKE_STATUS" }),
    ).toThrow();
  });

  it("rejects unknown keys (strict mode — no spoofed userId)", () => {
    expect(() =>
      inputSchema.parse({
        feedbackId: FEEDBACK_ID,
        status: "PLANNED",
        userId: "spoofed",
      }),
    ).toThrow();
  });

  it("rejects an empty feedbackId", () => {
    expect(() =>
      inputSchema.parse({ feedbackId: "", status: "PLANNED" }),
    ).toThrow();
  });
});

describe("feedback_center_update_status handler — happy path", () => {
  it("updates NEW → IN_PROGRESS, fires STATUS_CHANGE notifications, returns formatted card", async () => {
    seedHappyPath({
      initialStatus: "NEW",
      finalStatus: "IN_PROGRESS",
      watchers: [WATCHER_ID],
    });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, status: "IN_PROGRESS" },
      ctx,
    );

    expect(mocks.feedbackUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: FEEDBACK_ID },
        data: expect.objectContaining({ status: "IN_PROGRESS" }),
      }),
    );

    expect(mocks.notificationCreateMany).toHaveBeenCalledTimes(1);
    const notifyCall = mocks.notificationCreateMany.mock.calls[0][0] as {
      data: Array<{ userId: string; type: NotificationType }>;
    };
    const recipientIds = new Set(notifyCall.data.map((d) => d.userId));
    expect(recipientIds.has(FEEDBACK_AUTHOR_ID)).toBe(true);
    expect(recipientIds.has(WATCHER_ID)).toBe(true);
    expect(recipientIds.has(ADMIN_ID)).toBe(false);
    notifyCall.data.forEach((row) => {
      expect(row.type).toBe("STATUS_CHANGE");
    });

    expect(mocks.addCommentCoreFn).not.toHaveBeenCalled();

    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toMatch(/Status updated to/);
    expect(result.content[0].text).toContain("In Progress");
    expect(result.content[0].text).toContain(FEEDBACK_TITLE);

    expect(result.structuredContent.notificationsSent).toBe(2);
    expect(result.structuredContent.feedback.id).toBe(FEEDBACK_ID);
    expect(result.structuredContent.feedback.status).toBe("IN_PROGRESS");
    expect(result.structuredContent.officialCommentId).toBeUndefined();
  });

  it("uses singular 'notification' when count is 1", async () => {
    seedHappyPath({ watchers: [] });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, status: "PLANNED" },
      ctx,
    );

    expect(result.content[0].text).toMatch(/1 notification sent/);
  });

  it("skips notifications when status does not change", async () => {
    seedHappyPath({ initialStatus: "PLANNED", finalStatus: "PLANNED" });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, status: "PLANNED" },
      ctx,
    );

    expect(mocks.notificationCreateMany).not.toHaveBeenCalled();
    expect(result.structuredContent.notificationsSent).toBe(0);
    expect(mocks.feedbackUpdate).toHaveBeenCalled();
  });

  it("sets resolvedAt to a Date when transitioning to a terminal status", async () => {
    seedHappyPath({ initialStatus: "IN_PROGRESS", finalStatus: "COMPLETED" });

    await handler({ feedbackId: FEEDBACK_ID, status: "COMPLETED" }, ctx);

    const updateCall = mocks.feedbackUpdate.mock.calls[0][0] as {
      data: { status: string; resolvedAt: Date | null };
    };
    expect(updateCall.data.status).toBe("COMPLETED");
    expect(updateCall.data.resolvedAt).toBeInstanceOf(Date);
  });

  it("clears resolvedAt to null when transitioning to a non-terminal status", async () => {
    seedHappyPath({ initialStatus: "FIXED", finalStatus: "UNDER_REVIEW" });

    await handler({ feedbackId: FEEDBACK_ID, status: "UNDER_REVIEW" }, ctx);

    const updateCall = mocks.feedbackUpdate.mock.calls[0][0] as {
      data: { status: string; resolvedAt: Date | null };
    };
    expect(updateCall.data.resolvedAt).toBeNull();
  });
});

describe("feedback_center_update_status handler — note path", () => {
  it("posts an official admin comment via addCommentCore when note is provided", async () => {
    seedHappyPath({ watchers: [WATCHER_ID] });

    const result = await handler(
      {
        feedbackId: FEEDBACK_ID,
        status: "PLANNED",
        note: "Roadmap'd for Q3 — thanks for the report.",
      },
      ctx,
    );

    expect(mocks.addCommentCoreFn).toHaveBeenCalledTimes(1);
    expect(mocks.addCommentCoreFn).toHaveBeenCalledWith({
      userId: ADMIN_ID,
      callerRole: "ADMIN",
      feedbackId: FEEDBACK_ID,
      content: "Roadmap'd for Q3 — thanks for the report.",
      isOfficial: true,
    });

    expect(result.structuredContent.officialCommentId).toBe("cmt_admin_note");
    expect(result.content[0].text).toMatch(/Note posted as official comment/);
  });

  it("does NOT call addCommentCore when note is omitted", async () => {
    seedHappyPath();

    await handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx);

    expect(mocks.addCommentCoreFn).not.toHaveBeenCalled();
  });

  it("does NOT call addCommentCore when note is an empty string", async () => {
    seedHappyPath();

    await handler(
      { feedbackId: FEEDBACK_ID, status: "PLANNED", note: "" },
      ctx,
    );

    expect(mocks.addCommentCoreFn).not.toHaveBeenCalled();
  });
});

describe("feedback_center_update_status handler — admin gate (defense in depth)", () => {
  it("rejects non-admin caller with admin_required even after schema passes", async () => {
    seedHappyPath({ role: "USER" });

    await expect(
      handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx),
    ).rejects.toThrow(McpToolError);

    let capturedCode: string | undefined;
    try {
      await handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx);
    } catch (err) {
      if (err instanceof McpToolError) capturedCode = err.payload.code;
    }
    expect(capturedCode).toBe("admin_required");

    expect(mocks.feedbackUpdate).not.toHaveBeenCalled();
    expect(mocks.notificationCreateMany).not.toHaveBeenCalled();
    expect(mocks.addCommentCoreFn).not.toHaveBeenCalled();
  });

  it("rejects when the user record is missing entirely", async () => {
    mocks.userFindUnique.mockResolvedValue(null);

    let capturedCode: string | undefined;
    try {
      await handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx);
    } catch (err) {
      if (err instanceof McpToolError) capturedCode = err.payload.code;
    }
    expect(capturedCode).toBe("admin_required");
  });

  it("treats a downgraded role on a previously-admin token as non-admin", async () => {
    mocks.userFindUnique.mockResolvedValue({ role: "USER" });

    let capturedCode: string | undefined;
    try {
      await handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx);
    } catch (err) {
      if (err instanceof McpToolError) capturedCode = err.payload.code;
    }
    expect(capturedCode).toBe("admin_required");
  });
});

describe("feedback_center_update_status handler — error translation", () => {
  it("translates feedback_not_found from the core into not_found", async () => {
    mocks.userFindUnique.mockResolvedValue({ role: "ADMIN" });
    mocks.feedbackFindUnique.mockResolvedValue(null);

    let capturedCode: string | undefined;
    try {
      await handler({ feedbackId: FEEDBACK_ID, status: "PLANNED" }, ctx);
    } catch (err) {
      if (err instanceof McpToolError) capturedCode = err.payload.code;
    }
    expect(capturedCode).toBe("not_found");
  });
});
