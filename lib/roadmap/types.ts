import type { Prisma } from "@prisma/client";

/**
 * RoadmapItem with populated feedback relation
 * Includes feedback with votes, labels, type, status, and platform info
 */
export type RoadmapItemWithFeedback = Prisma.RoadmapItemGetPayload<{
  include: {
    feedback: {
      include: {
        votes: true;
        feedbackLabels: {
          include: {
            label: true;
          };
        };
        platform: {
          select: {
            name: true;
            slug: true;
          };
        };
      };
    };
  };
}>;

/**
 * RoadmapRelease with nested items
 * Each item includes populated feedback relation with vote count, status, type, labels
 */
export type RoadmapReleaseWithItems = Prisma.RoadmapReleaseGetPayload<{
  include: {
    items: {
      include: {
        feedback: {
          include: {
            votes: true;
            feedbackLabels: {
              include: {
                label: true;
              };
            };
            platform: {
              select: {
                name: true;
                slug: true;
              };
            };
          };
        };
      };
    };
    platform: {
      select: {
        name: true;
        slug: true;
      };
    };
  };
}>;

/**
 * Public roadmap data - only PUBLISHED releases with visible items
 * Filtered view for external/public consumption
 */
export type PublicRoadmapData = {
  releases: RoadmapReleaseWithItems[];
};
