import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock modules BEFORE importing route
vi.mock("@/lib/api/validate-api-key", () => ({
  requireApiKey: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    feedback: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
    },
  },
}));

// Import AFTER mocks
import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import { GET } from "../feedback/route";
import { GET as GET_DETAIL } from "../feedback/[id]/route";

const mockRequireApiKey = vi.mocked(requireApiKey);
const mockFindMany = vi.mocked(prisma.feedback.findMany);
const mockCount = vi.mocked(prisma.feedback.count);
const mockFindUnique = vi.mocked(prisma.feedback.findUnique);

const MOCK_FEEDBACK = {
  id: "fb-1",
  title: "Test feedback",
  description: "Test description",
  type: "BUG",
  status: "NEW",
  voteScore: 5,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-02T00:00:00Z"),
  platform: {
    name: "Test Platform",
    slug: "test-platform",
  },
  author: {
    name: "Test User",
    email: "test@example.com", // Should NOT be in response
  },
  feedbackLabels: [
    {
      label: { name: "bug" },
    },
  ],
  comments: [{ createdAt: new Date("2026-01-02T00:00:00Z") }],
  votes: [{ createdAt: new Date("2026-01-01T12:00:00Z") }],
};

const MOCK_DETAIL = {
  ...MOCK_FEEDBACK,
  comments: [
    {
      id: "comment-1",
      content: "Test comment",
      isOfficial: false,
      createdAt: new Date("2026-01-02T00:00:00Z"),
      user: {
        name: "Commenter",
        email: "commenter@example.com", // Should NOT be in response
      },
    },
  ],
  _count: {
    votes: 5,
  },
  duplicateOf: null,
};

describe("GET /api/external/feedback", () => {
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

    const req = new Request("http://localhost/api/external/feedback");
    const res = await GET(req);

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("API key required");
  });

  it("returns paginated feedback with valid key", async () => {
    mockFindMany.mockResolvedValue([MOCK_FEEDBACK] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(1);

    const req = new Request("http://localhost/api/external/feedback");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json.data).toHaveLength(1);
    expect(json.total).toBe(1);
    expect(json.page).toBe(1);
    expect(json.limit).toBe(50);
    expect(json.hasMore).toBe(false);

    // Verify no PII (email) in response
    expect(JSON.stringify(json)).not.toContain("test@example.com");
    expect(json.data[0].authorName).toBe("Test User");
  });

  it("respects limit parameter with max 100", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const req = new Request("http://localhost/api/external/feedback?limit=200");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 100, // Should cap at 100
      })
    );
  });

  it("respects page parameter", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(100);

    const req = new Request("http://localhost/api/external/feedback?page=3&limit=20");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 40, // (page 3 - 1) * 20
        take: 20,
      })
    );
  });

  it("filters by platform slug", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const req = new Request(
      "http://localhost/api/external/feedback?platform=test-platform"
    );
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          platform: expect.objectContaining({
            slug: "test-platform",
          }),
        }),
      })
    );
  });

  it("filters by type", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const req = new Request("http://localhost/api/external/feedback?type=BUG");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          type: "BUG",
        }),
      })
    );
  });

  it("filters by status", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const req = new Request("http://localhost/api/external/feedback?status=PLANNED");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          status: "PLANNED",
        }),
      })
    );
  });

  it("filters by since date", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const sinceDate = "2026-01-01T00:00:00Z";
    const req = new Request(
      `http://localhost/api/external/feedback?since=${sinceDate}`
    );
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: expect.any(Array),
            }),
          ]),
        }),
      })
    );
  });

  it("searches in title and description", async () => {
    mockFindMany.mockResolvedValue([] as unknown as Awaited<ReturnType<typeof mockFindMany>>);
    mockCount.mockResolvedValue(0);

    const req = new Request(
      "http://localhost/api/external/feedback?search=bug+fix"
    );
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          AND: expect.arrayContaining([
            expect.objectContaining({
              OR: expect.arrayContaining([
                expect.objectContaining({
                  title: expect.objectContaining({
                    contains: "bug fix",
                    mode: "insensitive",
                  }),
                }),
              ]),
            }),
          ]),
        }),
      })
    );
  });
});

describe("GET /api/external/feedback/[id]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockRequireApiKey.mockReturnValue(null);
  });

  it("returns 401 when API key is invalid", async () => {
    const errorResponse = Response.json(
      { error: "API key required" },
      { status: 401 }
    );
    mockRequireApiKey.mockReturnValue(errorResponse as unknown as ReturnType<typeof requireApiKey>);

    const req = new Request("http://localhost/api/external/feedback/fb-1");
    const res = await GET_DETAIL(req, {
      params: Promise.resolve({ id: "fb-1" }),
    });

    expect(res.status).toBe(401);
  });

  it("returns 404 for non-existent ID", async () => {
    mockFindUnique.mockResolvedValue(null);

    const req = new Request("http://localhost/api/external/feedback/non-existent");
    const res = await GET_DETAIL(req, {
      params: Promise.resolve({ id: "non-existent" }),
    });

    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.error).toBe("Feedback not found");
  });

  it("returns detail with comments for valid ID", async () => {
    mockFindUnique.mockResolvedValue(MOCK_DETAIL as unknown as Awaited<ReturnType<typeof mockFindUnique>>);

    const req = new Request("http://localhost/api/external/feedback/fb-1");
    const res = await GET_DETAIL(req, {
      params: Promise.resolve({ id: "fb-1" }),
    });

    expect(res.status).toBe(200);
    const json = await res.json();

    expect(json.id).toBe("fb-1");
    expect(json.title).toBe("Test feedback");
    expect(json.comments).toHaveLength(1);
    expect(json.comments[0].content).toBe("Test comment");
    expect(json.voteCount).toBe(5);
    expect(json.duplicateOfId).toBeNull();
  });

  it("excludes email from response", async () => {
    mockFindUnique.mockResolvedValue(MOCK_DETAIL as unknown as Awaited<ReturnType<typeof mockFindUnique>>);

    const req = new Request("http://localhost/api/external/feedback/fb-1");
    const res = await GET_DETAIL(req, {
      params: Promise.resolve({ id: "fb-1" }),
    });

    const json = await res.json();
    const jsonString = JSON.stringify(json);

    // Verify no emails in response
    expect(jsonString).not.toContain("test@example.com");
    expect(jsonString).not.toContain("commenter@example.com");

    // But names should be present
    expect(json.authorName).toBe("Test User");
    expect(json.comments[0].authorName).toBe("Commenter");
  });

  it("includes duplicateOfId when feedback is marked duplicate", async () => {
    const duplicateFeedback = {
      ...MOCK_DETAIL,
      duplicateOf: {
        id: "fb-original",
        title: "Original feedback",
      },
    };
    mockFindUnique.mockResolvedValue(duplicateFeedback as unknown as Awaited<ReturnType<typeof mockFindUnique>>);

    const req = new Request("http://localhost/api/external/feedback/fb-1");
    const res = await GET_DETAIL(req, {
      params: Promise.resolve({ id: "fb-1" }),
    });

    const json = await res.json();
    expect(json.duplicateOfId).toBe("fb-original");
  });
});
