import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock modules BEFORE importing the action
vi.mock("@/lib/authz", () => ({
  requireAdmin: vi.fn(),
}));

vi.mock("@/lib/export/query-export-feedback", () => ({
  queryExportFeedback: vi.fn(),
}));

vi.mock("@/lib/export/format-feedback-markdown", () => ({
  formatFeedbackMarkdown: vi.fn(),
}));

// Import AFTER mocks
import { requireAdmin } from "@/lib/authz";
import { queryExportFeedback } from "@/lib/export/query-export-feedback";
import { formatFeedbackMarkdown } from "@/lib/export/format-feedback-markdown";
import { exportFeedback } from "../export-feedback";
import type { FeedbackExportItem, ExportMetadata } from "@/lib/export/types";

const mockRequireAdmin = vi.mocked(requireAdmin);
const mockQuery = vi.mocked(queryExportFeedback);
const mockFormat = vi.mocked(formatFeedbackMarkdown);

const validFilters = {
  platformIds: ["p1"],
  types: [],
  statuses: [],
  dateFrom: null,
  dateTo: null,
  search: "",
  labels: [],
};

describe("exportFeedback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Default: admin is authenticated
    mockRequireAdmin.mockResolvedValue({
      user: { id: "user-1", role: "ADMIN" },
    } as unknown as Awaited<ReturnType<typeof requireAdmin>>);
  });

  it("requires admin authentication", async () => {
    const error = new Error("Unauthorized");
    mockRequireAdmin.mockRejectedValue(error);

    await expect(exportFeedback(validFilters)).rejects.toThrow("Unauthorized");
    expect(mockRequireAdmin).toHaveBeenCalled();
  });

  it("throws on invalid filters", async () => {
    await expect(exportFeedback(null)).rejects.toThrow();
    await expect(exportFeedback({})).rejects.toThrow();
    await expect(exportFeedback({ platformIds: "not-an-array" })).rejects.toThrow();
  });

  it("successfully exports feedback with valid filters", async () => {
    const mockItems: FeedbackExportItem[] = [
      {
        id: "fb-1",
        title: "Test Bug",
        description: "A test bug",
        type: "BUG" as const,
        status: "NEW" as const,
        voteScore: 5,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T00:00:00Z",
        resolvedAt: null,
        authorName: "John Doe",
        platformName: "Platform A",
        labels: ["urgent"],
        comments: [],
      },
    ];

    const mockMetadata: ExportMetadata = {
      generatedAt: "2024-01-15T12:00:00Z",
      platformNames: ["Platform A"],
      filterDescription: "All feedback",
      totalCount: 1,
      limitHit: false,
    };

    const mockMarkdown = "# Feedback Export\n\n## Platform A\n\n### Test Bug";

    mockQuery.mockResolvedValue({
      items: mockItems,
      metadata: mockMetadata,
    });
    mockFormat.mockReturnValue(mockMarkdown);

    const result = await exportFeedback(validFilters);

    expect(result).toEqual({
      markdown: mockMarkdown,
      metadata: {
        totalCount: 1,
        limitHit: false,
        fileName: expect.stringMatching(/^pulse-export-platform-a-\d{4}-\d{2}-\d{2}\.md$/),
      },
    });

    expect(mockRequireAdmin).toHaveBeenCalled();
    expect(mockQuery).toHaveBeenCalledWith(validFilters);
    expect(mockFormat).toHaveBeenCalledWith(mockItems, mockMetadata, validFilters);
  });

  it("handles empty results", async () => {
    const mockMetadata: ExportMetadata = {
      generatedAt: "2024-01-15T12:00:00Z",
      platformNames: ["Platform A"],
      filterDescription: "No results",
      totalCount: 0,
      limitHit: false,
    };

    const mockMarkdown = "# Feedback Export\n\nNo feedback found.";

    mockQuery.mockResolvedValue({
      items: [],
      metadata: mockMetadata,
    });
    mockFormat.mockReturnValue(mockMarkdown);

    const result = await exportFeedback(validFilters);

    expect(result.metadata.totalCount).toBe(0);
    expect(result.metadata.limitHit).toBe(false);
    expect(result.markdown).toBe(mockMarkdown);
  });

  it("generates filename with single platform name", async () => {
    const mockMetadata: ExportMetadata = {
      generatedAt: "2024-01-15T12:00:00Z",
      platformNames: ["My Platform"],
      filterDescription: "All feedback",
      totalCount: 5,
      limitHit: false,
    };

    mockQuery.mockResolvedValue({
      items: [],
      metadata: mockMetadata,
    });
    mockFormat.mockReturnValue("# Export");

    const result = await exportFeedback(validFilters);

    expect(result.metadata.fileName).toMatch(/^pulse-export-my-platform-\d{4}-\d{2}-\d{2}\.md$/);
  });

  it("generates filename with 'all' for multiple platforms", async () => {
    const mockMetadata: ExportMetadata = {
      generatedAt: "2024-01-15T12:00:00Z",
      platformNames: ["Platform A", "Platform B"],
      filterDescription: "All feedback",
      totalCount: 10,
      limitHit: false,
    };

    mockQuery.mockResolvedValue({
      items: [],
      metadata: mockMetadata,
    });
    mockFormat.mockReturnValue("# Export");

    const result = await exportFeedback(validFilters);

    expect(result.metadata.fileName).toMatch(/^pulse-export-all-\d{4}-\d{2}-\d{2}\.md$/);
  });

  it("handles limit hit flag", async () => {
    const mockMetadata: ExportMetadata = {
      generatedAt: "2024-01-15T12:00:00Z",
      platformNames: ["Platform A"],
      filterDescription: "Limited results",
      totalCount: 1000,
      limitHit: true,
    };

    mockQuery.mockResolvedValue({
      items: [],
      metadata: mockMetadata,
    });
    mockFormat.mockReturnValue("# Export (Limited)");

    const result = await exportFeedback(validFilters);

    expect(result.metadata.limitHit).toBe(true);
    expect(result.metadata.totalCount).toBe(1000);
  });

  it("passes filters with all fields to query", async () => {
    const complexFilters = {
      platformIds: ["p1", "p2"],
      types: ["BUG", "FEATURE"],
      statuses: ["NEW", "PLANNED"],
      dateFrom: "2024-01-01",
      dateTo: "2024-12-31",
      search: "test query",
      labels: ["urgent", "critical"],
    };

    mockQuery.mockResolvedValue({
      items: [],
      metadata: {
        generatedAt: "2024-01-15T12:00:00Z",
        platformNames: ["Platform A", "Platform B"],
        filterDescription: "Complex filter",
        totalCount: 0,
        limitHit: false,
      },
    });
    mockFormat.mockReturnValue("# Export");

    await exportFeedback(complexFilters);

    expect(mockQuery).toHaveBeenCalledWith(complexFilters);
  });

  it("converts platform name to slug correctly", async () => {
    const testCases = [
      { name: "Platform A", expected: "platform-a" },
      { name: "My Test Platform", expected: "my-test-platform" },
      { name: "UPPERCASE", expected: "uppercase" },
      { name: "Multiple   Spaces", expected: "multiple-spaces" },
    ];

    for (const testCase of testCases) {
      mockQuery.mockResolvedValue({
        items: [],
        metadata: {
          generatedAt: "2024-01-15T12:00:00Z",
          platformNames: [testCase.name],
          filterDescription: "Test",
          totalCount: 0,
          limitHit: false,
        },
      });
      mockFormat.mockReturnValue("# Export");

      const result = await exportFeedback(validFilters);

      expect(result.metadata.fileName).toMatch(
        new RegExp(`^pulse-export-${testCase.expected}-\\d{4}-\\d{2}-\\d{2}\\.md$`)
      );
    }
  });
});
