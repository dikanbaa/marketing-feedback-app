import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: { findUnique: vi.fn() },
    comment: { findFirst: vi.fn() },
    reopenRequest: {
      findFirst: vi.fn(),
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
    },
    notification: { createMany: vi.fn() },
    user: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { POST } from "../../feedback/[id]/reopen-request/route";
import { GET } from "../../feedback/[id]/reopen-requests/route";
import { PATCH } from "../../admin/reopen-requests/[requestId]/route";
import { GET as AdminGET } from "../../admin/reopen-requests/route";

const mockGetSession = vi.mocked(getSession);

const MOCK_USER_SESSION = {
  user: { id: "user-1", email: "user@test.com", role: "USER" },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

const MOCK_ADMIN_SESSION = {
  user: { id: "admin-1", email: "admin@test.com", role: "ADMIN" },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

function makeRequest(url: string, opts?: RequestInit) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
}

describe("POST /api/feedback/[id]/reopen-request", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("unauthorized");
  });

  it("returns 400 for missing reason", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("invalid_body");
  });

  it("returns 404 when feedback not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue(null);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 400 when feedback is not in terminal status", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "IN_PROGRESS",
      resolvedAt: null,
      updatedAt: new Date(),
      authorId: "user-1",
    } as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("not_terminal");
  });

  it("returns 400 when reopen window has expired", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 60);

    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "FIXED",
      resolvedAt: oldDate,
      updatedAt: oldDate,
      authorId: "user-1",
    } as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("window_expired");
  });

  it("returns 403 when user has not commented and is not author", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "FIXED",
      resolvedAt: new Date(),
      updatedAt: new Date(),
      authorId: "other-user",
    } as never);
    vi.mocked(prisma.comment.findFirst).mockResolvedValue(null);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("not_commenter");
  });

  it("returns 409 when user already has a pending request", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "FIXED",
      resolvedAt: new Date(),
      updatedAt: new Date(),
      authorId: "user-1",
    } as never);
    vi.mocked(prisma.reopenRequest.findFirst).mockResolvedValue({ id: "rr-1" } as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error).toBe("already_pending");
  });

  it("creates reopen request successfully for author", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "COMPLETED",
      resolvedAt: new Date(),
      updatedAt: new Date(),
      authorId: "user-1",
    } as never);
    vi.mocked(prisma.reopenRequest.findFirst).mockResolvedValue(null);

    const mockCreated = {
      id: "rr-new",
      feedbackId: "fb-1",
      requesterId: "user-1",
      reason: "Bug not fixed",
      status: "PENDING",
      createdAt: new Date(),
    };

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const mockTx = {
        reopenRequest: { create: vi.fn().mockResolvedValue(mockCreated) },
        user: { findMany: vi.fn().mockResolvedValue([{ id: "admin-1" }]) },
        notification: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      };
      return (fn as unknown as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
    });
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue(mockCreated as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "Bug not fixed" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.id).toBe("rr-new");
    expect(json.status).toBe("PENDING");
  });

  it("creates reopen request successfully for commenter", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({
      id: "fb-1",
      status: "DECLINED",
      resolvedAt: new Date(),
      updatedAt: new Date(),
      authorId: "other-user",
    } as never);
    vi.mocked(prisma.comment.findFirst).mockResolvedValue({ id: "c-1" } as never);
    vi.mocked(prisma.reopenRequest.findFirst).mockResolvedValue(null);

    const mockCreated = {
      id: "rr-new",
      feedbackId: "fb-1",
      requesterId: "user-1",
      reason: "New info available",
      status: "PENDING",
      createdAt: new Date(),
    };

    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const mockTx = {
        reopenRequest: { create: vi.fn().mockResolvedValue(mockCreated) },
        user: { findMany: vi.fn().mockResolvedValue([]) },
        notification: { createMany: vi.fn() },
      };
      return (fn as unknown as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
    });
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue(mockCreated as never);

    const res = await POST(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-request", {
        body: JSON.stringify({ reason: "New info available" }),
      }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(201);
  });
});

describe("GET /api/feedback/[id]/reopen-requests", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await GET(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-requests", { method: "GET" }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(401);
  });

  it("returns 404 when feedback not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue(null);

    const res = await GET(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-requests", { method: "GET" }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns reopen requests for a feedback item", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.feedback.findUnique).mockResolvedValue({ id: "fb-1" } as never);
    vi.mocked(prisma.reopenRequest.findMany).mockResolvedValue([
      { id: "rr-1", reason: "Test", status: "PENDING", createdAt: new Date() },
    ] as never);

    const res = await GET(
      makeRequest("http://localhost/api/feedback/fb-1/reopen-requests", { method: "GET" }),
      { params: Promise.resolve({ id: "fb-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.reopenRequests).toHaveLength(1);
  });
});

describe("PATCH /api/admin/reopen-requests/[requestId]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 for non-admin users", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid action", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "invalid" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(400);
  });

  it("returns 404 when request not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue(null);

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 400 when request already reviewed", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue({
      id: "rr-1",
      status: "APPROVED",
      feedbackId: "fb-1",
      feedback: { id: "fb-1", authorId: "user-1", status: "UNDER_REVIEW" },
    } as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("already_reviewed");
  });

  it("approves request and reverts feedback status", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue({
      id: "rr-1",
      status: "PENDING",
      feedbackId: "fb-1",
      requesterId: "user-1",
      feedback: { id: "fb-1", authorId: "user-1", status: "FIXED" },
    } as never);

    const mockUpdated = {
      id: "rr-1",
      status: "APPROVED",
      reviewedAt: new Date(),
      reviewedById: "admin-1",
    };

    let feedbackUpdateCalled = false;
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const mockTx = {
        reopenRequest: { update: vi.fn().mockResolvedValue(mockUpdated) },
        feedback: {
          update: vi.fn().mockImplementation(() => {
            feedbackUpdateCalled = true;
            return Promise.resolve({});
          }),
        },
        feedbackWatcher: { findMany: vi.fn().mockResolvedValue([]) },
        notification: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      };
      return (fn as unknown as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
    });

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(200);
    expect(feedbackUpdateCalled).toBe(true);
  });

  it("rejects request without changing feedback status", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.reopenRequest.findUnique).mockResolvedValue({
      id: "rr-1",
      status: "PENDING",
      feedbackId: "fb-1",
      requesterId: "user-1",
      feedback: { id: "fb-1", authorId: "user-1", status: "FIXED" },
    } as never);

    const mockUpdated = {
      id: "rr-1",
      status: "REJECTED",
      reviewedAt: new Date(),
      reviewedById: "admin-1",
    };

    let feedbackUpdateCalled = false;
    vi.mocked(prisma.$transaction).mockImplementation(async (fn) => {
      const mockTx = {
        reopenRequest: { update: vi.fn().mockResolvedValue(mockUpdated) },
        feedback: {
          update: vi.fn().mockImplementation(() => {
            feedbackUpdateCalled = true;
            return Promise.resolve({});
          }),
        },
        feedbackWatcher: { findMany: vi.fn().mockResolvedValue([]) },
        notification: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      };
      return (fn as unknown as (tx: typeof mockTx) => Promise<unknown>)(mockTx);
    });

    const res = await PATCH(
      makeRequest("http://localhost/api/admin/reopen-requests/rr-1", {
        body: JSON.stringify({ action: "reject" }),
      }),
      { params: Promise.resolve({ requestId: "rr-1" }) }
    );

    expect(res.status).toBe(200);
    expect(feedbackUpdateCalled).toBe(false);
  });
});

describe("GET /api/admin/reopen-requests", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 for non-admin users", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);

    const res = await AdminGET(
      makeRequest("http://localhost/api/admin/reopen-requests", { method: "GET" })
    );

    expect(res.status).toBe(401);
  });

  it("returns pending reopen requests for admin", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.reopenRequest.findMany).mockResolvedValue([
      {
        id: "rr-1",
        reason: "Bug not fixed",
        status: "PENDING",
        createdAt: new Date(),
        feedback: { id: "fb-1", title: "Test", status: "FIXED", platform: { name: "P", slug: "p" } },
        requester: { name: "User", email: "u@t.com" },
        reviewedBy: null,
      },
    ] as never);

    const res = await AdminGET(
      makeRequest("http://localhost/api/admin/reopen-requests", { method: "GET" })
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.reopenRequests).toHaveLength(1);
    expect(json.reopenRequests[0].id).toBe("rr-1");
  });
});
