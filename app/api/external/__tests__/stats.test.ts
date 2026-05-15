import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock modules BEFORE importing route
vi.mock("@/lib/api/validate-api-key", () => ({
  requireApiKey: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      count: vi.fn(),
      groupBy: vi.fn(),
      findMany: vi.fn(),
    },
    platform: {
      findMany: vi.fn(),
    },
  },
}));

// Import AFTER mocks
import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import { GET } from "../stats/route";

const mockRequireApiKey = vi.mocked(requireApiKey);
const mockCount = vi.mocked(prisma.feedback.count);
const mockGroupBy = vi.mocked(prisma.feedback.groupBy);
const mockFeedbackFindMany = vi.mocked(prisma.feedback.findMany);
const mockPlatformFindMany = vi.mocked(prisma.platform.findMany);

const MOCK_BY_TYPE = [
  { type: "BUG", _count: { _all: 45 } },
  { type: "FEATURE", _count: { _all: 30 } },
  { type: "IMPROVEMENT", _count: { _all: 15 } },
  { type: "OTHER", _count: { _all: 10 } },
];

const MOCK_BY_STATUS = [
  { status: "NEW", _count: { _all: 20 } },
  { status: "UNDER_REVIEW", _count: { _all: 15 } },
  { status: "PLANNED", _count: { _all: 25 } },
  { status: "IN_PROGRESS", _count: { _all: 10 } },
  { status: "COMPLETED", _count: { _all: 30 } },
];

const MOCK_PLATFORMS_WITH_COUNTS = [
  {
    name: "Platform A",
    slug: "platform-a",
    _count: { feedback: 50 },
    feedback: [{ id: "fb-1" }, { id: "fb-2" }],
  },
  {
    name: "Platform B",
    slug: "platform-b",
    _count: { feedback: 50 },
    feedback: [{ id: "fb-3" }, { id: "fb-4" }, { id: "fb-5" }],
  },
];

const MOCK_TOP_BY_VOTES = [
  {
    id: "fb-top-1",
    title: "Most voted feature",
    voteScore: 150,
    status: "PLANNED",
    platform: { slug: "platform-a" },
  },
  {
    id: "fb-top-2",
    title: "Second most voted",
    voteScore: 120,
    status: "IN_PROGRESS",
    platform: { slug: "platform-b" },
  },
];

describe("GET /api/external/stats", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Default: API key is valid (returns null)
    mockRequireApiKey.mockReturnValue(null);
  });

  it("returns 401 when API key is invalid", async () => {
    const errorResponse = Response.json(
      { error: "API key required" },
      { status: 401 }
    );
    mockRequireApiKey.mockReturnValue(errorResponse as unknown as ReturnType<typeof requireApiKey>);

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("API key required");
  });

  it("returns all stat sections", async () => {
    mockCount.mockResolvedValueOnce(100); // totalFeedback
    mockGroupBy.mockResolvedValueOnce(MOCK_BY_TYPE as unknown as Awaited<ReturnType<typeof mockGroupBy>>);
    mockGroupBy.mockResolvedValueOnce(MOCK_BY_STATUS as unknown as Awaited<ReturnType<typeof mockGroupBy>>);
    mockPlatformFindMany.mockResolvedValue(MOCK_PLATFORMS_WITH_COUNTS as unknown as Awaited<ReturnType<typeof mockPlatformFindMany>>);
    mockCount.mockResolvedValueOnce(15); // recentActivityCount
    mockFeedbackFindMany.mockResolvedValue(MOCK_TOP_BY_VOTES as unknown as Awaited<ReturnType<typeof mockFeedbackFindMany>>);

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = await res.json();

    // Check all required sections
    expect(json.totalFeedback).toBe(100);
    expect(json.byType).toEqual({
      BUG: 45,
      FEATURE: 30,
      IMPROVEMENT: 15,
      OTHER: 10,
    });
    expect(json.byStatus).toEqual({
      NEW: 20,
      UNDER_REVIEW: 15,
      PLANNED: 25,
      IN_PROGRESS: 10,
      COMPLETED: 30,
    });
    expect(json.byPlatform).toEqual({
      "platform-a": {
        name: "Platform A",
        count: 50,
        openCount: 2,
      },
      "platform-b": {
        name: "Platform B",
        count: 50,
        openCount: 3,
      },
    });
    expect(json.recentActivityCount).toBe(15);
    expect(json.topByVotes).toHaveLength(2);
    expect(json.topByVotes[0]).toEqual({
      id: "fb-top-1",
      title: "Most voted feature",
      voteScore: 150,
      platformSlug: "platform-a",
      status: "PLANNED",
    });
  });

  it("filters stats by platform when platform param provided", async () => {
    mockCount.mockResolvedValue(0);
    mockGroupBy.mockResolvedValue([]);
    mockPlatformFindMany.mockResolvedValue([]);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request(
      "http://localhost/api/external/stats?platform=test-platform"
    );
    await GET(req);

    // Verify platform filter is applied
    expect(mockCount).toHaveBeenCalledWith({
      where: { platform: { slug: "test-platform" } },
    });

    expect(mockGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { platform: { slug: "test-platform" } },
      })
    );

    expect(mockFeedbackFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { platform: { slug: "test-platform" } },
      })
    );
  });

  it("queries recent activity from last 7 days", async () => {
    mockCount.mockResolvedValue(0);
    mockGroupBy.mockResolvedValue([]);
    mockPlatformFindMany.mockResolvedValue([]);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/stats");
    await GET(req);

    // Find the recentActivityCount call (second mockCount call)
    const recentActivityCall = mockCount.mock.calls[1];
    expect(recentActivityCall).toBeDefined();
    expect(recentActivityCall[0]).toMatchObject({
      where: {
        OR: [
          {
            createdAt: {
              gte: expect.any(Date),
            },
          },
          {
            comments: {
              some: {
                createdAt: {
                  gte: expect.any(Date),
                },
              },
            },
          },
        ],
      },
    });

    // Verify the date is approximately 7 days ago
    const callArg = recentActivityCall[0] as {
      where: { OR: Array<{ createdAt?: { gte: Date } }> };
    };
    const dateThreshold = callArg.where.OR[0]?.createdAt?.gte;
    expect(dateThreshold).toBeInstanceOf(Date);
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    expect(dateThreshold!.getTime()).toBeCloseTo(sevenDaysAgo, -4); // Within 10 seconds
  });

  it("limits top votes to 5 items", async () => {
    mockCount.mockResolvedValue(0);
    mockGroupBy.mockResolvedValue([]);
    mockPlatformFindMany.mockResolvedValue([]);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/stats");
    await GET(req);

    expect(mockFeedbackFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { voteScore: "desc" },
        take: 5,
      })
    );
  });

  it("handles empty data gracefully", async () => {
    mockCount.mockResolvedValue(0);
    mockGroupBy.mockResolvedValue([]);
    mockPlatformFindMany.mockResolvedValue([]);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json.totalFeedback).toBe(0);
    expect(json.byType).toEqual({});
    expect(json.byStatus).toEqual({});
    expect(json.byPlatform).toEqual({});
    expect(json.recentActivityCount).toBe(0);
    expect(json.topByVotes).toEqual([]);
  });

  it("handles database errors gracefully", async () => {
    mockCount.mockRejectedValue(new Error("Database connection failed"));

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe("Failed to fetch statistics");
  });

  it("transforms groupBy results correctly", async () => {
    mockCount.mockResolvedValue(100);
    mockGroupBy.mockResolvedValueOnce([
      { type: "BUG", _count: { _all: 10 } },
    ] as unknown as Awaited<ReturnType<typeof mockGroupBy>>);
    mockGroupBy.mockResolvedValueOnce([
      { status: "NEW", _count: { _all: 5 } },
    ] as unknown as Awaited<ReturnType<typeof mockGroupBy>>);
    mockPlatformFindMany.mockResolvedValue([]);
    mockCount.mockResolvedValueOnce(0);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    const json = await res.json();

    // Verify the transformation from array to Record
    expect(json.byType).toEqual({ BUG: 10 });
    expect(json.byStatus).toEqual({ NEW: 5 });
  });

  it("calculates platform openCount correctly", async () => {
    mockCount.mockResolvedValue(0);
    mockGroupBy.mockResolvedValue([]);
    mockPlatformFindMany.mockResolvedValue([
      {
        name: "Test Platform",
        slug: "test",
        _count: { feedback: 20 },
        feedback: [{ id: "1" }, { id: "2" }, { id: "3" }],
      },
    ] as unknown as Awaited<ReturnType<typeof mockPlatformFindMany>>);
    mockCount.mockResolvedValueOnce(0);
    mockFeedbackFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/stats");
    const res = await GET(req);

    const json = await res.json();

    expect(json.byPlatform.test).toEqual({
      name: "Test Platform",
      count: 20,
      openCount: 3, // Length of feedback array
    });
  });
});
