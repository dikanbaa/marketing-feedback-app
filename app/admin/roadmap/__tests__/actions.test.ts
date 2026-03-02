import { describe, it, expect, vi, beforeEach } from "vitest";
import { NotificationType } from "@prisma/client";

// Mock modules before importing the actions
vi.mock("@/lib/db", () => ({
  prisma: {
    roadmapRelease: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      updateMany: vi.fn(),
    },
    roadmapItem: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
    feedback: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    notification: {
      createMany: vi.fn(),
    },
    platformGithubRepo: {
      findMany: vi.fn(),
    },
    feedbackGithubIssue: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

vi.mock("@/lib/authz", () => ({
  requireAdmin: vi.fn(),
  requireSession: vi.fn(),
}));

vi.mock("@/lib/github", () => ({
  createGithubIssue: vi.fn(),
  buildGithubIssueBody: vi.fn(),
  searchGithubIssues: vi.fn(),
}));

vi.mock("@/lib/notifications/recipients", () => ({
  getFeedbackRecipientIds: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

// Import after mocking
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/authz";
import { createGithubIssue, buildGithubIssueBody, searchGithubIssues } from "@/lib/github";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";
import {
  addFeedbackToRelease,
  addCustomItem,
  addGithubIssueItem,
  removeItemFromRelease,
  reorderItems,
  toggleItemVisibility,
  searchGithubIssuesForPlatform,
} from "../actions";

const mockPrisma = vi.mocked(prisma);
const mockRequireAdmin = vi.mocked(requireAdmin);
const mockCreateGithubIssue = vi.mocked(createGithubIssue);
const mockBuildGithubIssueBody = vi.mocked(buildGithubIssueBody);
const mockSearchGithubIssues = vi.mocked(searchGithubIssues);
const mockGetFeedbackRecipientIds = vi.mocked(getFeedbackRecipientIds);

const MOCK_ADMIN_SESSION = {
  user: {
    id: "admin-1",
    email: "admin@example.com",
    role: "ADMIN" as const,
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

describe("Roadmap Actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdmin.mockResolvedValue(MOCK_ADMIN_SESSION as never);
  });

  describe("addFeedbackToRelease", () => {
    it("creates item and transitions feedback from NEW to PLANNED with notification", async () => {
      const feedbackId = "fb-123";
      const roadmapReleaseId = "rel-456";
      const authorId = "user-1";

      // Mock feedback lookup
      (mockPrisma.feedback.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: feedbackId,
        title: "Test feedback",
        description: "Description",
        status: "NEW",
        platformId: "plat-1",
        authorId,
        platform: { name: "Test Platform" },
        githubIssues: [],
      });

      // Mock position lookup
      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 2,
      });

      // Mock recipient IDs
      mockGetFeedbackRecipientIds.mockResolvedValue(["user-1", "user-2"]);

      // Mock transaction
      (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (callback: (tx: typeof prisma) => Promise<void>) => {
          await callback(mockPrisma as typeof prisma);
        }
      );

      // Mock GitHub repos (empty to skip issue creation)
      (mockPrisma.platformGithubRepo.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      await addFeedbackToRelease({ feedbackId, roadmapReleaseId });

      expect(mockPrisma.roadmapItem.create).toHaveBeenCalledWith({
        data: {
          type: "FEEDBACK",
          roadmapReleaseId,
          feedbackId,
          position: 3,
        },
      });

      expect(mockPrisma.feedback.update).toHaveBeenCalledWith({
        where: { id: feedbackId },
        data: { status: "PLANNED" },
      });

      expect(mockPrisma.notification.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({
            feedbackId,
            type: NotificationType.STATUS_CHANGE,
            statusFrom: "NEW",
            statusTo: "PLANNED",
          }),
        ]),
      });
    });

    it("does not transition feedback when status is IN_PROGRESS (status guard)", async () => {
      const feedbackId = "fb-456";
      const roadmapReleaseId = "rel-789";

      // Mock feedback with IN_PROGRESS status
      (mockPrisma.feedback.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: feedbackId,
        title: "In progress feedback",
        description: "Description",
        status: "IN_PROGRESS",
        platformId: "plat-1",
        authorId: "user-1",
        platform: { name: "Test Platform" },
        githubIssues: [],
      });

      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 1,
      });

      (mockPrisma.roadmapItem.create as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: "item-1",
      });

      await addFeedbackToRelease({ feedbackId, roadmapReleaseId });

      // Should create item but NOT update status or notify
      expect(mockPrisma.roadmapItem.create).toHaveBeenCalled();
      expect(mockPrisma.feedback.update).not.toHaveBeenCalled();
      expect(mockPrisma.notification.createMany).not.toHaveBeenCalled();
    });

    it("returns error when feedback is already in a release (duplicate constraint)", async () => {
      const feedbackId = "fb-duplicate";
      const roadmapReleaseId = "rel-123";

      (mockPrisma.feedback.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: feedbackId,
        title: "Duplicate feedback",
        description: "Description",
        status: "NEW",
        platformId: "plat-1",
        authorId: "user-1",
        platform: { name: "Test Platform" },
        githubIssues: [],
      });

      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 0,
      });

      // Mock Prisma unique constraint error
      (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mockRejectedValue({
        code: "P2002",
        meta: { target: ["feedbackId"] },
      });

      // The action catches the Prisma error and returns redirectTo,
      // which triggers redirect() that we mocked to throw
      await expect(
        addFeedbackToRelease({ feedbackId, roadmapReleaseId })
      ).rejects.toThrow();
    });
    it("creates GitHub issue when transitioning to PLANNED", async () => {
      const feedbackId = "fb-gh";
      const roadmapReleaseId = "rel-gh";

      (mockPrisma.feedback.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: feedbackId,
        title: "GitHub feedback",
        description: "Create issue for this",
        status: "NEW",
        platformId: "plat-1",
        authorId: "user-1",
        platform: { name: "Test Platform" },
        githubIssues: [],
      });

      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      mockGetFeedbackRecipientIds.mockResolvedValue([]);

      (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (callback: (tx: typeof prisma) => Promise<void>) => {
          await callback(mockPrisma as typeof prisma);
        }
      );

      (mockPrisma.platformGithubRepo.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
        { id: "repo-1", owner: "org", repo: "test-repo" },
      ]);

      mockBuildGithubIssueBody.mockReturnValue("Issue body");
      mockCreateGithubIssue.mockResolvedValue({
        number: 42,
        url: "https://github.com/org/test-repo/issues/42",
      });

      await addFeedbackToRelease({ feedbackId, roadmapReleaseId });

      expect(mockCreateGithubIssue).toHaveBeenCalledWith({
        owner: "org",
        repo: "test-repo",
        title: "GitHub feedback",
        body: "Issue body",
      });

      expect(mockPrisma.feedbackGithubIssue.create).toHaveBeenCalledWith({
        data: {
          feedbackId,
          platformGithubRepoId: "repo-1",
          githubIssueNumber: 42,
          githubIssueUrl: "https://github.com/org/test-repo/issues/42",
        },
      });
    });

    it("sets position to max+1 when adding to release with existing items", async () => {
      const feedbackId = "fb-pos";
      const roadmapReleaseId = "rel-pos";

      (mockPrisma.feedback.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: feedbackId,
        title: "Position test",
        description: "Description",
        status: "NEW",
        platformId: "plat-1",
        authorId: "user-1",
        platform: { name: "Test Platform" },
        githubIssues: [],
      });

      // Mock last item with position 5
      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 5,
      });

      mockGetFeedbackRecipientIds.mockResolvedValue([]);

      (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (callback: (tx: typeof prisma) => Promise<void>) => {
          await callback(mockPrisma as typeof prisma);
        }
      );

      (mockPrisma.platformGithubRepo.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      await addFeedbackToRelease({ feedbackId, roadmapReleaseId });

      expect(mockPrisma.roadmapItem.create).toHaveBeenCalledWith({
        data: {
          type: "FEEDBACK",
          roadmapReleaseId,
          feedbackId,
          position: 6,
        },
      });
    });
  });

  describe("addCustomItem", () => {
    it("creates custom item with correct type and fields", async () => {
      const roadmapReleaseId = "rel-custom";
      const title = "Custom feature";
      const description = "Custom description";

      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 3,
      });

      (mockPrisma.roadmapItem.create as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: "item-custom",
      });

      await addCustomItem({ roadmapReleaseId, title, description });

      expect(mockPrisma.roadmapItem.create).toHaveBeenCalledWith({
        data: {
          type: "CUSTOM",
          roadmapReleaseId,
          title,
          description,
          position: 4,
        },
      });
    });
  });

  describe("addGithubIssueItem", () => {
    it("creates item with type GITHUB_ISSUE and correct fields", async () => {
      const roadmapReleaseId = "rel-gh-item";
      const title = "GitHub Issue #123";
      const githubIssueUrl = "https://github.com/org/repo/issues/123";
      const githubIssueNumber = 123;

      (mockPrisma.roadmapItem.findFirst as ReturnType<typeof vi.fn>).mockResolvedValue({
        position: 1,
      });

      (mockPrisma.roadmapItem.create as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: "item-gh",
      });

      await addGithubIssueItem({ roadmapReleaseId, title, githubIssueUrl, githubIssueNumber });

      expect(mockPrisma.roadmapItem.create).toHaveBeenCalledWith({
        data: {
          type: "GITHUB_ISSUE",
          roadmapReleaseId,
          title,
          githubIssueUrl,
          githubIssueNumber,
          position: 2,
        },
      });
    });
  });

  describe("removeItemFromRelease", () => {
    it("deletes item without reverting feedback status", async () => {
      const itemId = "item-remove";

      (mockPrisma.roadmapItem.delete as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: itemId,
      });

      await removeItemFromRelease({ itemId });

      expect(mockPrisma.roadmapItem.delete).toHaveBeenCalledWith({
        where: { id: itemId },
      });

      // Should NOT call feedback.update
      expect(mockPrisma.feedback.update).not.toHaveBeenCalled();
    });
  });

  describe("reorderItems", () => {
    it("updates positions in transaction", async () => {
      const roadmapReleaseId = "rel-reorder";
      const itemIds = ["item-1", "item-2", "item-3"];

      // Mock $transaction to accept array of promises
      (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mockImplementation(
        async (queries: unknown[]) => {
          return queries.map(() => ({}));
        }
      );

      await reorderItems({ roadmapReleaseId, itemIds });

      // Verify $transaction was called with an array of 3 items
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(
        expect.any(Array)
      );
      const callArg = (mockPrisma.$transaction as ReturnType<typeof vi.fn>).mock.calls[0][0];
      expect(Array.isArray(callArg)).toBe(true);
      expect(callArg).toHaveLength(3);
    });
  });

  describe("toggleItemVisibility", () => {
    it("toggles isVisible from true to false", async () => {
      const itemId = "item-visible";

      (mockPrisma.roadmapItem.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: itemId,
        isVisible: true,
      });

      (mockPrisma.roadmapItem.update as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: itemId,
        isVisible: false,
      });

      await toggleItemVisibility({ itemId });

      expect(mockPrisma.roadmapItem.update).toHaveBeenCalledWith({
        where: { id: itemId },
        data: { isVisible: false },
      });
    });

    it("toggles isVisible from false to true", async () => {
      const itemId = "item-hidden";

      (mockPrisma.roadmapItem.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: itemId,
        isVisible: false,
      });

      (mockPrisma.roadmapItem.update as ReturnType<typeof vi.fn>).mockResolvedValue({
        id: itemId,
        isVisible: true,
      });

      await toggleItemVisibility({ itemId });

      expect(mockPrisma.roadmapItem.update).toHaveBeenCalledWith({
        where: { id: itemId },
        data: { isVisible: true },
      });
    });

    it("returns error when item not found", async () => {
      const itemId = "item-nonexistent";

      (mockPrisma.roadmapItem.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      try {
        await toggleItemVisibility({ itemId });
      } catch (error) {
        expect((error as Error).message).toContain("REDIRECT:/admin/roadmap?error=item_not_found");
      }

      expect(mockPrisma.roadmapItem.update).not.toHaveBeenCalled();
    });
  });

  describe("searchGithubIssuesForPlatform", () => {
    it("returns issues from all platform repos", async () => {
      const platformId = "plat-search";
      const query = "bug";

      mockRequireAdmin.mockResolvedValue(MOCK_ADMIN_SESSION);

      (mockPrisma.platformGithubRepo.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([
        { id: "repo-1", owner: "org1", repo: "repo1" },
        { id: "repo-2", owner: "org2", repo: "repo2" },
      ]);

      mockSearchGithubIssues
        .mockResolvedValueOnce([
          {
            number: 1,
            title: "Bug 1",
            state: "open",
            html_url: "https://github.com/org1/repo1/issues/1",
            labels: ["bug"],
          },
        ])
        .mockResolvedValueOnce([
          {
            number: 2,
            title: "Bug 2",
            state: "open",
            html_url: "https://github.com/org2/repo2/issues/2",
            labels: ["bug"],
          },
        ]);

      const result = await searchGithubIssuesForPlatform(platformId, query);

      expect(result.hasRepos).toBe(true);
      expect(result.issues).toHaveLength(2);
      expect(result.issues[0]).toMatchObject({
        number: 1,
        repoOwner: "org1",
        repoName: "repo1",
      });
      expect(result.issues[1]).toMatchObject({
        number: 2,
        repoOwner: "org2",
        repoName: "repo2",
      });
    });

    it("returns empty array when platform has no repos", async () => {
      const platformId = "plat-no-repos";
      const query = "feature";

      mockRequireAdmin.mockResolvedValue(MOCK_ADMIN_SESSION);

      (mockPrisma.platformGithubRepo.findMany as ReturnType<typeof vi.fn>).mockResolvedValue([]);

      const result = await searchGithubIssuesForPlatform(platformId, query);

      expect(result.hasRepos).toBe(false);
      expect(result.issues).toHaveLength(0);
    });
  });
});
