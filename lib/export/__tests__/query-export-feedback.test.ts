import { describe, it, expect, vi, beforeEach } from "vitest";
import { FeedbackStatus, FeedbackType } from "@prisma/client";

// Mock modules BEFORE importing functions
vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findMany: vi.fn(),
    },
  },
}));

// Import AFTER mocks
import { prisma } from "@/lib/db";
import { queryExportFeedback } from "../query-export-feedback";
import type { ExportFilters } from "../types";

const mockFindMany = vi.mocked(prisma.feedback.findMany);

function makeFilters(overrides = {}): ExportFilters {
  return {
    platformIds: [],
    types: [],
    statuses: [],
    dateFrom: null,
    dateTo: null,
    search: "",
    labels: [],
    ...overrides,
  };
}

function makeMockFeedback(overrides = {}) {
  return {
    id: "fb-1",
    title: "Test Feedback",
    description: "Test description",
    type: FeedbackType.FEATURE,
    successSubtype: null,
    status: FeedbackStatus.NEW,
    voteScore: 5,
    createdAt: new Date("2026-03-01"),
    updatedAt: new Date("2026-03-01"),
    resolvedAt: null,
    platformId: "platform-1",
    authorId: "user-1",
    duplicateOfId: null,
    author: { name: "Test User" },
    platform: { name: "Test Platform", slug: "test-platform" },
    feedbackLabels: [],
    comments: [],
    ...overrides,
  };
}

describe("queryExportFeedback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns empty items when no feedback found", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items).toEqual([]);
    expect(result.metadata.totalCount).toBe(0);
    expect(result.metadata.limitHit).toBe(false);
  });

  it("includes duplicateOfId: null in where clause", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          duplicateOfId: null,
        }),
      })
    );
  });

  it("filters by single platform", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ platformIds: ["p1"] });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platformId: { in: ["p1"] },
        }),
      })
    );
  });

  it("filters by multiple platforms", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ platformIds: ["p1", "p2", "p3"] });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platformId: { in: ["p1", "p2", "p3"] },
        }),
      })
    );
  });

  it("filters by feedback types", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ types: ["BUG", "FEATURE"] });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: { in: ["BUG", "FEATURE"] },
        }),
      })
    );
  });

  it("filters by feedback statuses", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ statuses: ["NEW", "PLANNED"] });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: { in: ["NEW", "PLANNED"] },
        }),
      })
    );
  });

  it("filters by date range", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({
      dateFrom: "2026-03-01",
      dateTo: "2026-03-31",
    });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: {
            gte: new Date("2026-03-01"),
            lte: new Date("2026-03-31"),
          },
        }),
      })
    );
  });

  it("filters by date from only", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ dateFrom: "2026-03-01" });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: expect.objectContaining({
            gte: new Date("2026-03-01"),
          }),
        }),
      })
    );
  });

  it("filters by date to only", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ dateTo: "2026-03-31" });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          createdAt: expect.objectContaining({
            lte: new Date("2026-03-31"),
          }),
        }),
      })
    );
  });

  it("filters by search term in title and description", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ search: "crash" });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [
            { title: { contains: "crash", mode: "insensitive" } },
            { description: { contains: "crash", mode: "insensitive" } },
          ],
        }),
      })
    );
  });

  it("filters by labels", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ labels: ["UI", "Performance"] });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          feedbackLabels: {
            some: {
              label: {
                name: { in: ["UI", "Performance"] },
              },
            },
          },
        }),
      })
    );
  });

  it("returns single feedback item with correct structure", async () => {
    const mockFeedback = makeMockFeedback();
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toEqual({
      id: "fb-1",
      title: "Test Feedback",
      description: "Test description",
      type: "FEATURE",
      status: "NEW",
      voteScore: 5,
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
      resolvedAt: null,
      authorName: "Test User",
      platformName: "Test Platform",
      labels: [],
      comments: [],
    });
  });

  it("converts author name to Anonymous when null", async () => {
    const mockFeedback = makeMockFeedback({
      author: { name: null },
    });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].authorName).toBe("Anonymous");
  });

  it("includes comments with correct structure", async () => {
    const mockFeedback = makeMockFeedback({
      comments: [
        {
          content: "Great idea!",
          isOfficial: false,
          createdAt: new Date("2026-03-02"),
          user: { name: "Commenter" },
        },
        {
          content: "We agree",
          isOfficial: true,
          createdAt: new Date("2026-03-03"),
          user: { name: "Admin" },
        },
      ],
    });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].comments).toHaveLength(2);
    expect(result.items[0].comments[0]).toEqual({
      content: "Great idea!",
      authorName: "Commenter",
      isOfficial: false,
      createdAt: "2026-03-02T00:00:00.000Z",
    });
    expect(result.items[0].comments[1]).toEqual({
      content: "We agree",
      authorName: "Admin",
      isOfficial: true,
      createdAt: "2026-03-03T00:00:00.000Z",
    });
  });

  it("converts comment author name to Anonymous when null", async () => {
    const mockFeedback = makeMockFeedback({
      comments: [
        {
          content: "Comment",
          isOfficial: false,
          createdAt: new Date("2026-03-02"),
          user: { name: null },
        },
      ],
    });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].comments[0].authorName).toBe("Anonymous");
  });

  it("includes labels from feedbackLabels", async () => {
    const mockFeedback = makeMockFeedback({
      feedbackLabels: [
        { label: { name: "UI" } },
        { label: { name: "Performance" } },
      ],
    });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].labels).toEqual(["UI", "Performance"]);
  });

  it("sets limitHit to false when results under limit", async () => {
    const mockFeedback = makeMockFeedback();
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.metadata.limitHit).toBe(false);
  });

  it("sets limitHit to true when results exceed limit", async () => {
    // Create 501 items to exceed the 500 limit
    const items = Array.from({ length: 501 }, (_, i) =>
      makeMockFeedback({ id: `fb-${i}` })
    );
    mockFindMany.mockResolvedValue(items);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.metadata.limitHit).toBe(true);
    expect(result.items).toHaveLength(500);
  });

  it("returns exactly 500 items when limit is hit", async () => {
    const items = Array.from({ length: 501 }, (_, i) =>
      makeMockFeedback({ id: `fb-${i}` })
    );
    mockFindMany.mockResolvedValue(items);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items).toHaveLength(500);
  });

  it("requests EXPORT_LIMIT + 1 items from database", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 501,
      })
    );
  });

  it("orders results by createdAt descending", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { createdAt: "desc" },
      })
    );
  });

  it("includes correct relations in query", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          author: { select: { name: true } },
          platform: { select: { name: true, slug: true } },
          feedbackLabels: { select: { label: { select: { name: true } } } },
          comments: expect.any(Object),
        }),
      })
    );
  });

  it("limits comments to 3 per item", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          comments: expect.objectContaining({
            take: 3,
          }),
        }),
      })
    );
  });

  it("orders comments by createdAt descending", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          comments: expect.objectContaining({
            orderBy: { createdAt: "desc" },
          }),
        }),
      })
    );
  });

  it("extracts unique platform names for metadata", async () => {
    const mockFeedback1 = makeMockFeedback({
      id: "fb-1",
      platform: { name: "Platform A", slug: "platform-a" },
    });
    const mockFeedback2 = makeMockFeedback({
      id: "fb-2",
      platform: { name: "Platform B", slug: "platform-b" },
    });
    const mockFeedback3 = makeMockFeedback({
      id: "fb-3",
      platform: { name: "Platform A", slug: "platform-a" },
    });
    mockFindMany.mockResolvedValue([mockFeedback1, mockFeedback2, mockFeedback3]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.metadata.platformNames).toEqual(
      expect.arrayContaining(["Platform A", "Platform B"])
    );
    expect(result.metadata.platformNames).toHaveLength(2);
  });

  it("includes generatedAt timestamp in metadata", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.metadata.generatedAt).toBeDefined();
    expect(typeof result.metadata.generatedAt).toBe("string");
    // Should be ISO string
    expect(result.metadata.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("includes filter description in metadata", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({ statuses: ["NEW"] });
    const result = await queryExportFeedback(filters);

    expect(result.metadata.filterDescription).toBeDefined();
    expect(typeof result.metadata.filterDescription).toBe("string");
  });

  it("sets totalCount to number of returned items", async () => {
    const items = [
      makeMockFeedback({ id: "fb-1" }),
      makeMockFeedback({ id: "fb-2" }),
      makeMockFeedback({ id: "fb-3" }),
    ];
    mockFindMany.mockResolvedValue(items);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.metadata.totalCount).toBe(3);
  });

  it("handles resolved date conversion", async () => {
    const mockFeedback = makeMockFeedback({
      resolvedAt: new Date("2026-03-05"),
    });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].resolvedAt).toBe("2026-03-05T00:00:00.000Z");
  });

  it("handles null resolved date", async () => {
    const mockFeedback = makeMockFeedback({ resolvedAt: null });
    mockFindMany.mockResolvedValue([mockFeedback]);

    const filters = makeFilters();
    const result = await queryExportFeedback(filters);

    expect(result.items[0].resolvedAt).toBeNull();
  });

  it("combines multiple filters correctly", async () => {
    mockFindMany.mockResolvedValue([]);

    const filters = makeFilters({
      platformIds: ["p1"],
      types: ["BUG"],
      statuses: ["NEW"],
      dateFrom: "2026-03-01",
      search: "crash",
    });
    await queryExportFeedback(filters);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          duplicateOfId: null,
          platformId: { in: ["p1"] },
          type: { in: ["BUG"] },
          status: { in: ["NEW"] },
          createdAt: expect.objectContaining({
            gte: new Date("2026-03-01"),
          }),
          OR: [
            { title: { contains: "crash", mode: "insensitive" } },
            { description: { contains: "crash", mode: "insensitive" } },
          ],
        }),
      })
    );
  });
});
