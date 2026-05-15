import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    platform: {
      findMany: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  definition,
  description,
  handler,
  inputSchema,
  name,
} from "@/lib/mcp/tools/list-platforms";

const findManyMock = vi.mocked(prisma.platform.findMany) as unknown as ReturnType<
  typeof vi.fn
>;

const BASE_URL = "https://pulse.example";

const TERMINAL_STATUSES = [
  "COMPLETED",
  "DECLINED",
  "FIXED",
  "SHIPPED",
  "NOT_A_BUG",
];

const platformRow = (overrides: {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  serviceStatus?: string;
  color?: string | null;
  totalCount: number;
  openCount: number;
}) => ({
  id: overrides.id,
  name: overrides.name,
  slug: overrides.slug,
  description: overrides.description ?? null,
  serviceStatus: overrides.serviceStatus ?? "OPERATIONAL",
  color: overrides.color ?? null,
  _count: { feedback: overrides.totalCount },
  feedback: Array.from({ length: overrides.openCount }, (_, i) => ({
    id: `${overrides.id}_open_${i}`,
  })),
});

beforeEach(() => {
  findManyMock.mockReset();
});

describe("feedback_center_list_platforms tool definition", () => {
  it("uses the canonical service_action name", () => {
    expect(name).toBe("feedback_center_list_platforms");
    expect(definition.name).toBe("feedback_center_list_platforms");
  });

  it("ships an actionable description", () => {
    expect(description).toMatch(/list all platforms/i);
    expect(description).toMatch(/slug/i);
  });

  it("exposes a parameterless raw input shape to the SDK", () => {
    expect(definition.inputSchema).toEqual({});
    expect(inputSchema.parse({})).toEqual({});
  });
});

describe("feedback_center_list_platforms handler", () => {
  it("returns Markdown content + structured platforms array on the happy path", async () => {
    findManyMock.mockResolvedValue([
      platformRow({
        id: "plat_001",
        name: "Risk Calc",
        slug: "risk-calc",
        description: "Credit risk modeling.",
        serviceStatus: "OPERATIONAL",
        color: "#5b8def",
        totalCount: 184,
        openCount: 47,
      }),
      platformRow({
        id: "plat_002",
        name: "Portfolio Analyzer",
        slug: "portfolio-analyzer",
        description: "Multi-asset attribution.",
        serviceStatus: "DEGRADED",
        color: "#7b5bef",
        totalCount: 92,
        openCount: 31,
      }),
      platformRow({
        id: "plat_003",
        name: "Onboarding Hub",
        slug: "onboarding-hub",
        description: null,
        serviceStatus: "MAINTENANCE",
        color: null,
        totalCount: 23,
        openCount: 6,
      }),
    ]);

    const result = await handler({}, { baseUrl: BASE_URL });

    expect(result.content).toHaveLength(1);
    expect(result.content[0].type).toBe("text");
    expect(result.content[0].text).toContain("Risk Calc");
    expect(result.content[0].text).toContain(
      `${BASE_URL}/platforms/risk-calc`,
    );
    expect(result.content[0].text).toContain("47");

    expect(result.structuredContent.platforms).toEqual([
      {
        id: "plat_001",
        name: "Risk Calc",
        slug: "risk-calc",
        description: "Credit risk modeling.",
        serviceStatus: "OPERATIONAL",
        feedbackCount: 184,
        openCount: 47,
        color: "#5b8def",
      },
      {
        id: "plat_002",
        name: "Portfolio Analyzer",
        slug: "portfolio-analyzer",
        description: "Multi-asset attribution.",
        serviceStatus: "DEGRADED",
        feedbackCount: 92,
        openCount: 31,
        color: "#7b5bef",
      },
      {
        id: "plat_003",
        name: "Onboarding Hub",
        slug: "onboarding-hub",
        description: null,
        serviceStatus: "MAINTENANCE",
        feedbackCount: 23,
        openCount: 6,
        color: null,
      },
    ]);
  });

  it("orders platforms by name asc and excludes terminal statuses from openCount", async () => {
    findManyMock.mockResolvedValue([]);

    await handler({}, { baseUrl: BASE_URL });

    expect(findManyMock).toHaveBeenCalledTimes(1);
    const args = findManyMock.mock.calls[0][0];
    expect(args.orderBy).toEqual({ name: "asc" });
    expect(args.include._count).toEqual({ select: { feedback: true } });
    expect(args.include.feedback.where.status.notIn).toEqual(TERMINAL_STATUSES);
    expect(args.include.feedback.select).toEqual({ id: true });
  });

  it("derives openCount from the filtered feedback array, not _count", async () => {
    findManyMock.mockResolvedValue([
      platformRow({
        id: "plat_999",
        name: "Status Lab",
        slug: "status-lab",
        totalCount: 50,
        openCount: 4,
      }),
    ]);

    const result = await handler({}, { baseUrl: BASE_URL });

    expect(result.structuredContent.platforms[0]).toMatchObject({
      feedbackCount: 50,
      openCount: 4,
    });
  });

  it("returns each platform with the exact ExternalPlatform shape — no extra keys", async () => {
    findManyMock.mockResolvedValue([
      platformRow({
        id: "plat_shape",
        name: "Shape Test",
        slug: "shape-test",
        totalCount: 1,
        openCount: 1,
      }),
    ]);

    const result = await handler({}, { baseUrl: BASE_URL });
    const p = result.structuredContent.platforms[0];

    expect(Object.keys(p).sort()).toEqual(
      [
        "color",
        "description",
        "feedbackCount",
        "id",
        "name",
        "openCount",
        "serviceStatus",
        "slug",
      ].sort(),
    );
  });

  it("returns a friendly empty-state message when no platforms exist", async () => {
    findManyMock.mockResolvedValue([]);

    const result = await handler({}, { baseUrl: BASE_URL });

    expect(result.structuredContent.platforms).toEqual([]);
    expect(result.content[0].text).toBe("No platforms registered yet.");
  });
});
