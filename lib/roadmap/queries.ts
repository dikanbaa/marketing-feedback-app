import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

/**
 * Shared include for roadmap items with full feedback relations
 */
const roadmapItemInclude = {
  feedback: {
    include: {
      votes: true,
      feedbackLabels: {
        include: {
          label: true,
        },
      },
      platform: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  },
} satisfies Prisma.RoadmapItemInclude;

/**
 * Get all roadmap releases for a platform (admin view)
 * Includes DRAFT releases and all items
 * Orders releases by position, items by position within each release
 */
export async function getRoadmapForPlatform(platformId: string) {
  return prisma.roadmapRelease.findMany({
    where: { platformId },
    include: {
      items: {
        include: roadmapItemInclude,
        orderBy: { position: "asc" },
      },
      platform: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
    orderBy: { position: "asc" },
  });
}

/**
 * Get public roadmap for a platform (public view)
 * Only PUBLISHED releases with visible items
 * Orders releases by position, items by position
 */
export async function getPublicRoadmapForPlatform(platformId: string) {
  return prisma.roadmapRelease.findMany({
    where: {
      platformId,
      status: "PUBLISHED",
    },
    include: {
      items: {
        where: { isVisible: true },
        include: roadmapItemInclude,
        orderBy: { position: "asc" },
      },
      platform: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
    orderBy: { position: "asc" },
  });
}

/**
 * Get global roadmap overview for all platforms (admin view)
 * Returns platforms with release counts, total item count, last updated
 */
export async function getGlobalRoadmapOverview() {
  const platforms = await prisma.platform.findMany({
    include: {
      roadmapReleases: {
        include: {
          items: true,
        },
      },
    },
  });

  return platforms.map((platform) => {
    const draftCount = platform.roadmapReleases.filter((r) => r.status === "DRAFT").length;
    const publishedCount = platform.roadmapReleases.filter((r) => r.status === "PUBLISHED").length;
    const totalItemCount = platform.roadmapReleases.reduce(
      (sum, release) => sum + release.items.length,
      0
    );
    const lastUpdated = platform.roadmapReleases.reduce((latest, release) => {
      return release.updatedAt > latest ? release.updatedAt : latest;
    }, new Date(0));

    return {
      platformId: platform.id,
      platformName: platform.name,
      platformSlug: platform.slug,
      draftCount,
      publishedCount,
      totalItemCount,
      lastUpdated: lastUpdated.getTime() > 0 ? lastUpdated : null,
    };
  });
}

/**
 * Get a single roadmap release with all items and feedback relations
 */
export async function getRoadmapRelease(releaseId: string) {
  return prisma.roadmapRelease.findUnique({
    where: { id: releaseId },
    include: {
      items: {
        include: roadmapItemInclude,
        orderBy: { position: "asc" },
      },
      platform: {
        select: {
          name: true,
          slug: true,
        },
      },
    },
  });
}

/**
 * Get feedback items available for roadmap (not yet added to any release)
 * Returns feedback items for a platform that have no roadmapItems relation
 */
export async function getFeedbackAvailableForRoadmap(platformId: string) {
  return prisma.feedback.findMany({
    where: {
      platformId,
      roadmapItems: {
        none: {},
      },
    },
    select: {
      id: true,
      title: true,
      type: true,
      status: true,
      voteScore: true,
      createdAt: true,
    },
    orderBy: [{ voteScore: "desc" }, { createdAt: "desc" }],
  });
}
