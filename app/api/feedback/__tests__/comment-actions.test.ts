import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    comment: {
      findUnique: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  },
}));

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { PATCH, DELETE } from "../../feedback/[id]/comments/[commentId]/route";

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
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
}

describe("PATCH /api/feedback/[id]/comments/[commentId]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(401);
  });

  it("returns 400 for invalid body", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toBe("invalid_body");
  });

  it("returns 404 when comment not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue(null);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 404 when comment belongs to different feedback", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-other",
      createdAt: new Date(),
    } as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 403 when user is not the author", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "other-user",
      feedbackId: "fb-1",
      createdAt: new Date(),
    } as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("forbidden");
  });

  it("returns 403 when edit window has expired", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - 2);

    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-1",
      createdAt: oldDate,
    } as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("edit_window_expired");
  });

  it("updates comment successfully within edit window", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-1",
      createdAt: new Date(),
    } as never);

    const mockUpdated = {
      id: "c-1",
      content: "Updated content",
      editedAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(prisma.comment.update).mockResolvedValue(mockUpdated as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Updated content" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.content).toBe("Updated content");
    expect(json.editedAt).toBeDefined();

    expect(prisma.comment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "c-1" },
        data: expect.objectContaining({ content: "Updated content" }),
      })
    );
  });

  it("does not allow admin to edit another user's comment", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-1",
      createdAt: new Date(),
    } as never);

    const res = await PATCH(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", {
        body: JSON.stringify({ content: "Admin edit" }),
      }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("forbidden");
  });
});

describe("DELETE /api/feedback/[id]/comments/[commentId]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await DELETE(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(401);
  });

  it("returns 404 when comment not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue(null);

    const res = await DELETE(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(404);
  });

  it("returns 403 when user is not author and not admin", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "other-user",
      feedbackId: "fb-1",
    } as never);

    const res = await DELETE(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(403);
    const json = await res.json();
    expect(json.error).toBe("forbidden");
  });

  it("allows author to delete their own comment", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-1",
    } as never);
    vi.mocked(prisma.comment.delete).mockResolvedValue({} as never);

    const res = await DELETE(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(prisma.comment.delete).toHaveBeenCalledWith({ where: { id: "c-1" } });
  });

  it("allows admin to delete any comment", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    vi.mocked(prisma.comment.findUnique).mockResolvedValue({
      id: "c-1",
      userId: "user-1",
      feedbackId: "fb-1",
    } as never);
    vi.mocked(prisma.comment.delete).mockResolvedValue({} as never);

    const res = await DELETE(
      makeRequest("http://localhost/api/feedback/fb-1/comments/c-1", { method: "DELETE" }),
      { params: Promise.resolve({ id: "fb-1", commentId: "c-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
  });
});
