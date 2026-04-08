import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock modules BEFORE importing route
vi.mock("@/lib/api/validate-api-key", () => ({
  requireApiKey: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    platform: {
      findMany: vi.fn(),
    },
  },
}));

// Import AFTER mocks
import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import { GET } from "../platforms/route";

const mockRequireApiKey = vi.mocked(requireApiKey);
const mockFindMany = vi.mocked(prisma.platform.findMany);

const MOCK_PLATFORMS = [
  {
    id: "platform-1",
    name: "Test Platform",
    slug: "test-platform",
    description: "A test platform",
    serviceStatus: "OPERATIONAL",
    color: "#3b82f6",
    _count: {
      feedback: 100,
    },
    feedback: [
      { id: "fb-1" },
      { id: "fb-2" },
      { id: "fb-3" },
    ],
  },
  {
    id: "platform-2",
    name: "Another Platform",
    slug: "another-platform",
    description: "Another test platform",
    serviceStatus: "MAINTENANCE",
    color: "#ef4444",
    _count: {
      feedback: 50,
    },
    feedback: [
      { id: "fb-4" },
    ],
  },
];

describe("GET /api/external/platforms", () => {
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

    const req = new Request("http://localhost/api/external/platforms");
    const res = await GET(req);

    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("API key required");
  });

  it("returns array of platforms with counts", async () => {
    mockFindMany.mockResolvedValue(MOCK_PLATFORMS as unknown as Awaited<ReturnType<typeof mockFindMany>>);

    const req = new Request("http://localhost/api/external/platforms");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = await res.json();

    expect(Array.isArray(json)).toBe(true);
    expect(json).toHaveLength(2);

    // First platform
    expect(json[0].id).toBe("platform-1");
    expect(json[0].name).toBe("Test Platform");
    expect(json[0].slug).toBe("test-platform");
    expect(json[0].description).toBe("A test platform");
    expect(json[0].feedbackCount).toBe(100);
    expect(json[0].openCount).toBe(3); // Non-closed feedback items
    expect(json[0].color).toBe("#3b82f6");

    // Second platform
    expect(json[1].id).toBe("platform-2");
    expect(json[1].name).toBe("Another Platform");
    expect(json[1].feedbackCount).toBe(50);
    expect(json[1].openCount).toBe(1);
  });

  it("includes serviceStatus for each platform", async () => {
    mockFindMany.mockResolvedValue(MOCK_PLATFORMS as unknown as Awaited<ReturnType<typeof mockFindMany>>);

    const req = new Request("http://localhost/api/external/platforms");
    const res = await GET(req);

    const json = await res.json();

    expect(json[0].serviceStatus).toBe("OPERATIONAL");
    expect(json[1].serviceStatus).toBe("MAINTENANCE");
  });

  it("queries platforms ordered by name", async () => {
    mockFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/platforms");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { name: "asc" },
      })
    );
  });

  it("includes feedback count and filters open feedback", async () => {
    mockFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/platforms");
    await GET(req);

    expect(mockFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          _count: {
            select: { feedback: true },
          },
          feedback: {
            where: {
              status: {
                notIn: ["COMPLETED", "DECLINED", "FIXED", "SHIPPED", "NOT_A_BUG"],
              },
            },
            select: { id: true },
          },
        }),
      })
    );
  });

  it("returns empty array when no platforms exist", async () => {
    mockFindMany.mockResolvedValue([]);

    const req = new Request("http://localhost/api/external/platforms");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const json = await res.json();

    expect(Array.isArray(json)).toBe(true);
    expect(json).toHaveLength(0);
  });

  it("handles database errors gracefully", async () => {
    mockFindMany.mockRejectedValue(new Error("Database connection failed"));

    const req = new Request("http://localhost/api/external/platforms");
    const res = await GET(req);

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.error).toBe("Failed to fetch platforms");
  });
});
