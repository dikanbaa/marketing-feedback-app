import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock modules before importing the route handler
vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    substrateLaunch: {
      findMany: vi.fn(),
    },
  },
}));

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { GET } from "../launches/[feedbackId]/route";

const mockGetSession = vi.mocked(getSession);
const mockFindMany = vi.mocked(prisma.substrateLaunch.findMany);

const MOCK_SESSION = {
  user: {
    id: "user-1",
    email: "test@example.com",
    role: "USER",
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

function makeRequest() {
  return new Request("http://localhost/api/substrate/launches/fb-123", {
    method: "GET",
  });
}

function makeParams(feedbackId: string) {
  return { params: Promise.resolve({ feedbackId }) };
}

describe("GET /api/substrate/launches/:feedbackId", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toBe("unauthorized");
  });

  it("returns launches for a valid feedback ID", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockLaunches = [
      {
        id: "launch-1",
        feedbackId: "fb-123",
        redirectUrl: "https://substrate.example.com/session/abc",
        launchedBy: "test@example.com",
        launchedAt: new Date("2026-02-25T10:00:00Z"),
      },
      {
        id: "launch-2",
        feedbackId: "fb-123",
        redirectUrl: "https://substrate.example.com/session/def",
        launchedBy: "other@example.com",
        launchedAt: new Date("2026-02-24T10:00:00Z"),
      },
    ];
    mockFindMany.mockResolvedValue(mockLaunches as never);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.launches).toHaveLength(2);
    expect(json.launches[0].id).toBe("launch-1");
    expect(json.launches[1].id).toBe("launch-2");
  });

  it("returns empty array for feedback with no launches", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([]);

    const res = await GET(makeRequest(), makeParams("fb-999"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.launches).toEqual([]);
  });

  it("queries database with correct feedbackId and ordering", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([]);

    await GET(makeRequest(), makeParams("fb-456"));

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { feedbackId: "fb-456" },
      orderBy: { launchedAt: "desc" },
      select: {
        id: true,
        feedbackId: true,
        redirectUrl: true,
        launchedBy: true,
        launchedAt: true,
      },
    });
  });
});
