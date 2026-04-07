import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

type FeedbackDetailOptions = {
  includeDuplicateOf?: boolean;
  includeScreenshots?: boolean;
  includeAttachments?: boolean;
};

export async function getFeedbackDetail(id: string, opts: FeedbackDetailOptions = {}) {
  const include: Prisma.FeedbackInclude = {
    platform: {
      select: {
        name: true,
        slug: true,
        githubRepos: { select: { owner: true, repo: true } },
      },
    },
    author: { select: { name: true, email: true } },
  };

  if (opts.includeDuplicateOf) {
    include.duplicateOf = { select: { id: true, title: true } };
  }

  if (opts.includeScreenshots) {
    include.screenshots = {
      select: { id: true, filename: true },
      orderBy: { createdAt: "asc" },
    };
  }

  if (opts.includeAttachments) {
    include.attachments = {
      select: { id: true, filename: true, mimeType: true, size: true },
      orderBy: { createdAt: "asc" },
    };
  }

  return prisma.feedback.findUnique({ where: { id }, include });
}

export async function getFeedbackComments(feedbackId: string) {
  return prisma.comment.findMany({
    where: { feedbackId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      content: true,
      isOfficial: true,
      editedAt: true,
      createdAt: true,
      updatedAt: true,
      userId: true,
      user: { select: { name: true, email: true } },
      screenshots: { select: { id: true, filename: true }, orderBy: { createdAt: "asc" } },
    },
  });
}
