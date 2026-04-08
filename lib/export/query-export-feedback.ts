import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type {
  ExportFilters,
  FeedbackExportItem,
  ExportMetadata,
  ExportComment,
} from "./types";

const EXPORT_LIMIT = 500;

function buildFilterDescription(filters: ExportFilters): string {
  const parts: string[] = [];

  if (filters.statuses.length > 0) {
    parts.push(`Status: ${filters.statuses.join(", ")}`);
  }

  if (filters.types.length > 0) {
    parts.push(`Type: ${filters.types.join(", ")}`);
  }

  if (filters.dateFrom || filters.dateTo) {
    const from = filters.dateFrom ?? "beginning";
    const to = filters.dateTo ?? "now";
    parts.push(`Date: ${from} to ${to}`);
  }

  if (filters.search) {
    parts.push(`Search: '${filters.search}'`);
  }

  if (filters.labels.length > 0) {
    parts.push(`Labels: ${filters.labels.join(", ")}`);
  }

  return parts.length > 0 ? parts.join(" | ") : "No filters applied";
}

export async function queryExportFeedback(
  filters: ExportFilters
): Promise<{ items: FeedbackExportItem[]; metadata: ExportMetadata }> {
  const where: Prisma.FeedbackWhereInput = {
    duplicateOfId: null,
  };

  if (filters.platformIds.length > 0) {
    where.platformId = { in: filters.platformIds };
  }

  if (filters.types.length > 0) {
    where.type = { in: filters.types };
  }

  if (filters.statuses.length > 0) {
    where.status = { in: filters.statuses };
  }

  if (filters.dateFrom) {
    where.createdAt = { ...(where.createdAt as Record<string, Date>), gte: new Date(filters.dateFrom) };
  }

  if (filters.dateTo) {
    where.createdAt = { ...(where.createdAt as Record<string, Date>), lte: new Date(filters.dateTo) };
  }

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: "insensitive" } },
      { description: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (filters.labels.length > 0) {
    where.feedbackLabels = {
      some: {
        label: {
          name: { in: filters.labels },
        },
      },
    };
  }

  const results = await prisma.feedback.findMany({
    where,
    take: EXPORT_LIMIT + 1,
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { name: true } },
      platform: { select: { name: true, slug: true } },
      feedbackLabels: { select: { label: { select: { name: true } } } },
      comments: {
        take: 3,
        orderBy: { createdAt: "desc" },
        select: {
          content: true,
          isOfficial: true,
          createdAt: true,
          user: { select: { name: true } },
        },
      },
    },
  });

  const limitHit = results.length > EXPORT_LIMIT;
  const slicedResults = limitHit ? results.slice(0, EXPORT_LIMIT) : results;

  const items: FeedbackExportItem[] = slicedResults.map((fb) => ({
    id: fb.id,
    title: fb.title,
    description: fb.description,
    type: fb.type,
    status: fb.status,
    voteScore: fb.voteScore,
    createdAt: fb.createdAt.toISOString(),
    updatedAt: fb.updatedAt.toISOString(),
    resolvedAt: fb.resolvedAt ? fb.resolvedAt.toISOString() : null,
    authorName: fb.author.name ?? "Anonymous",
    platformName: fb.platform.name,
    labels: fb.feedbackLabels.map((fl) => fl.label.name),
    comments: fb.comments.map(
      (c): ExportComment => ({
        content: c.content,
        authorName: c.user.name ?? "Anonymous",
        isOfficial: c.isOfficial,
        createdAt: c.createdAt.toISOString(),
      })
    ),
  }));

  const platformNames = [...new Set(items.map((item) => item.platformName))];

  const metadata: ExportMetadata = {
    generatedAt: new Date().toISOString(),
    platformNames,
    filterDescription: buildFilterDescription(filters),
    totalCount: items.length,
    limitHit,
  };

  return { items, metadata };
}
