import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { FeedbackStatus, NotificationType } from "@prisma/client";

type StoredFeedback = {
  id: string;
  title: string;
  status: FeedbackStatus;
};
type StoredReopenRequest = {
  id: string;
  feedbackId: string;
  requesterId: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: Date;
};
type StoredNotification = {
  userId: string;
  feedbackId: string;
  type: NotificationType;
};
type StoredAdmin = { id: string; role: "ADMIN" | "USER" };

const mocks = vi.hoisted(() => ({
  feedbackStore: new Map<string, StoredFeedback>(),
  reopenStore: [] as StoredReopenRequest[],
  notificationStore: [] as StoredNotification[],
  adminStore: [] as StoredAdmin[],
  nextRequestId: { value: 1 },
}));

vi.mock("@/lib/db", () => {
  const adminFindMany = async ({
    where,
  }: {
    where: { role: "ADMIN" | "USER" };
  }) =>
    mocks.adminStore
      .filter((u) => u.role === where.role)
      .map((u) => ({ id: u.id }));

  const tx = {
    reopenRequest: {
      create: vi.fn(
        async ({
          data,
        }: {
          data: { feedbackId: string; requesterId: string; reason: string };
          select?: Record<string, unknown>;
        }) => {
          const created: StoredReopenRequest = {
            id: `rr_${mocks.nextRequestId.value++}`,
            feedbackId: data.feedbackId,
            requesterId: data.requesterId,
            reason: data.reason,
            status: "PENDING",
            createdAt: new Date(),
          };
          mocks.reopenStore.push(created);
          return { id: created.id };
        },
      ),
    },
    user: { findMany: vi.fn(adminFindMany) },
    notification: {
      createMany: vi.fn(
        async ({
          data,
        }: {
          data: Array<{
            userId: string;
            feedbackId: string;
            type: NotificationType;
          }>;
        }) => {
          data.forEach((n) => mocks.notificationStore.push(n));
          return { count: data.length };
        },
      ),
    },
  };

  return {
    prisma: {
      feedback: {
        findUnique: vi.fn(
          async ({ where }: { where: { id: string } }) => {
            const fb = mocks.feedbackStore.get(where.id);
            if (!fb) return null;
            return { id: fb.id, title: fb.title, status: fb.status };
          },
        ),
      },
      reopenRequest: {
        findFirst: vi.fn(
          async ({
            where,
          }: {
            where: {
              feedbackId: string;
              requesterId: string;
              status: "PENDING" | "APPROVED" | "REJECTED";
            };
          }) => {
            const found = mocks.reopenStore.find(
              (r) =>
                r.feedbackId === where.feedbackId &&
                r.requesterId === where.requesterId &&
                r.status === where.status,
            );
            return found ? { id: found.id } : null;
          },
        ),
      },
      user: { findMany: vi.fn(adminFindMany) },
      notification: { createMany: vi.fn() },
      $transaction: vi.fn((fn) => fn(tx)),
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
} from "@/lib/mcp/tools/request-reopen";

const FEEDBACK_ID = "fbk_rr1";
const FEEDBACK_TITLE = "Search occasionally returns stale results";
const USER_ID = "usr_alice";
const ADMIN_ID = "usr_admin";
const ctx = { userId: USER_ID };

function seedFeedback(status: FeedbackStatus) {
  mocks.feedbackStore.set(FEEDBACK_ID, {
    id: FEEDBACK_ID,
    title: FEEDBACK_TITLE,
    status,
  });
}

beforeEach(() => {
  mocks.feedbackStore.clear();
  mocks.reopenStore.length = 0;
  mocks.notificationStore.length = 0;
  mocks.adminStore.length = 0;
  mocks.nextRequestId.value = 1;
  vi.mocked(prisma.feedback.findUnique).mockClear();
  vi.mocked(prisma.reopenRequest.findFirst).mockClear();
  vi.mocked(prisma.user.findMany).mockClear();
  vi.mocked(prisma.$transaction).mockClear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("feedback_center_request_reopen metadata", () => {
  it("exports canonical name", () => {
    expect(name).toBe("feedback_center_request_reopen");
    expect(definition.name).toBe("feedback_center_request_reopen");
  });

  it("description names the four closed statuses", () => {
    expect(description).toContain("DECLINED");
    expect(description).toContain("COMPLETED");
    expect(description).toContain("FIXED");
    expect(description).toContain("NOT_A_BUG");
  });

  it("input schema is strict and enforces reason bounds", () => {
    expect(
      inputSchema.safeParse({ feedbackId: FEEDBACK_ID, reason: "ok" }).success,
    ).toBe(true);
    expect(
      inputSchema.safeParse({
        feedbackId: FEEDBACK_ID,
        reason: "x",
        userId: "spoof",
      }).success,
    ).toBe(false);
    expect(
      inputSchema.safeParse({ feedbackId: FEEDBACK_ID, reason: "" }).success,
    ).toBe(false);
    expect(
      inputSchema.safeParse({
        feedbackId: FEEDBACK_ID,
        reason: "x".repeat(2001),
      }).success,
    ).toBe(false);
    expect(
      inputSchema.safeParse({ feedbackId: "", reason: "ok" }).success,
    ).toBe(false);
    expect(inputSchema.safeParse({}).success).toBe(false);
  });
});

describe("feedback_center_request_reopen handler — happy path", () => {
  it("creates a PENDING ReopenRequest on a closed feedback and notifies admins", async () => {
    seedFeedback("DECLINED");
    mocks.adminStore.push({ id: ADMIN_ID, role: "ADMIN" });

    const result = await handler(
      {
        feedbackId: FEEDBACK_ID,
        reason: "We have new evidence the bug still occurs in v3.2.",
      },
      ctx,
    );

    expect(mocks.reopenStore).toHaveLength(1);
    expect(mocks.reopenStore[0]).toMatchObject({
      feedbackId: FEEDBACK_ID,
      requesterId: USER_ID,
      reason: "We have new evidence the bug still occurs in v3.2.",
      status: "PENDING",
    });

    expect(mocks.notificationStore).toHaveLength(1);
    expect(mocks.notificationStore[0]).toEqual({
      userId: ADMIN_ID,
      feedbackId: FEEDBACK_ID,
      type: "REOPEN_REQUEST",
    });

    expect(result.structuredContent).toEqual({
      id: mocks.reopenStore[0].id,
      notificationsSent: 1,
    });
    expect(result.content).toHaveLength(1);
    expect(result.content[0].text).toBe(
      `📩 Reopen request submitted for **${FEEDBACK_TITLE}**. An admin will review your reason.`,
    );
  });

  it.each<FeedbackStatus>(["DECLINED", "COMPLETED", "FIXED", "NOT_A_BUG"])(
    "accepts %s as a closed status",
    async (status) => {
      seedFeedback(status);
      mocks.adminStore.push({ id: ADMIN_ID, role: "ADMIN" });

      const result = await handler(
        { feedbackId: FEEDBACK_ID, reason: "Reason text" },
        ctx,
      );

      expect(mocks.reopenStore).toHaveLength(1);
      expect(result.structuredContent.notificationsSent).toBe(1);
    },
  );

  it("does not self-notify when the requester is also an admin", async () => {
    seedFeedback("FIXED");
    mocks.adminStore.push({ id: USER_ID, role: "ADMIN" });
    mocks.adminStore.push({ id: ADMIN_ID, role: "ADMIN" });

    const result = await handler(
      { feedbackId: FEEDBACK_ID, reason: "Repro again" },
      ctx,
    );

    expect(mocks.notificationStore).toHaveLength(1);
    expect(mocks.notificationStore[0].userId).toBe(ADMIN_ID);
    expect(result.structuredContent.notificationsSent).toBe(1);
  });

  it("returns notificationsSent=0 when there are no admins", async () => {
    seedFeedback("COMPLETED");

    const result = await handler(
      { feedbackId: FEEDBACK_ID, reason: "Reason" },
      ctx,
    );

    expect(mocks.notificationStore).toHaveLength(0);
    expect(result.structuredContent.notificationsSent).toBe(0);
    expect(mocks.reopenStore).toHaveLength(1);
  });
});

describe("feedback_center_request_reopen handler — errors", () => {
  it("rejects when feedback does not exist (not_found)", async () => {
    let caught: McpToolError | null = null;
    try {
      await handler({ feedbackId: "missing", reason: "Reason" }, ctx);
    } catch (err) {
      caught = err as McpToolError;
    }
    expect(caught).toBeInstanceOf(McpToolError);
    expect(caught?.payload.code).toBe("not_found");
    expect(mocks.reopenStore).toHaveLength(0);
  });

  it.each<FeedbackStatus>([
    "NEW",
    "UNDER_REVIEW",
    "PLANNED",
    "IN_PROGRESS",
    "SHIPPED",
  ])(
    "rejects open status %s with validation_failed + closed-state message",
    async (status) => {
      seedFeedback(status);

      let caught: McpToolError | null = null;
      try {
        await handler({ feedbackId: FEEDBACK_ID, reason: "Reason text" }, ctx);
      } catch (err) {
        caught = err as McpToolError;
      }

      expect(caught).toBeInstanceOf(McpToolError);
      expect(caught?.payload.code).toBe("validation_failed");
      expect(caught?.payload.details?.reason).toContain("not in a closed state");
      expect(mocks.reopenStore).toHaveLength(0);
    },
  );

  it("rejects duplicate pending request from same user", async () => {
    seedFeedback("DECLINED");
    mocks.adminStore.push({ id: ADMIN_ID, role: "ADMIN" });
    mocks.reopenStore.push({
      id: "rr_existing",
      feedbackId: FEEDBACK_ID,
      requesterId: USER_ID,
      reason: "Earlier reason",
      status: "PENDING",
      createdAt: new Date(),
    });

    let caught: McpToolError | null = null;
    try {
      await handler({ feedbackId: FEEDBACK_ID, reason: "Reason" }, ctx);
    } catch (err) {
      caught = err as McpToolError;
    }

    expect(caught).toBeInstanceOf(McpToolError);
    expect(caught?.payload.code).toBe("validation_failed");
    expect(caught?.payload.details?.reason).toContain("pending reopen request");
    expect(mocks.reopenStore).toHaveLength(1);
    expect(mocks.notificationStore).toHaveLength(0);
  });

  it("permits a new request after a previous one was rejected", async () => {
    seedFeedback("DECLINED");
    mocks.adminStore.push({ id: ADMIN_ID, role: "ADMIN" });
    mocks.reopenStore.push({
      id: "rr_old",
      feedbackId: FEEDBACK_ID,
      requesterId: USER_ID,
      reason: "Old reason",
      status: "REJECTED",
      createdAt: new Date(),
    });

    const result = await handler(
      {
        feedbackId: FEEDBACK_ID,
        reason: "Fresh attempt with new evidence",
      },
      ctx,
    );

    expect(mocks.reopenStore).toHaveLength(2);
    expect(result.structuredContent.notificationsSent).toBe(1);
  });

  it("rejects empty reason at the schema layer", async () => {
    seedFeedback("DECLINED");
    await expect(
      handler({ feedbackId: FEEDBACK_ID, reason: "" }, ctx),
    ).rejects.toThrow();
    expect(mocks.reopenStore).toHaveLength(0);
  });

  it("rejects oversized reason at the schema layer", async () => {
    seedFeedback("DECLINED");
    await expect(
      handler({ feedbackId: FEEDBACK_ID, reason: "x".repeat(2001) }, ctx),
    ).rejects.toThrow();
    expect(mocks.reopenStore).toHaveLength(0);
  });

  it("rejects extra keys (no userId injection)", async () => {
    seedFeedback("DECLINED");
    await expect(
      handler(
        { feedbackId: FEEDBACK_ID, reason: "Reason", userId: "spoof" },
        ctx,
      ),
    ).rejects.toThrow();
    expect(mocks.reopenStore).toHaveLength(0);
  });
});
