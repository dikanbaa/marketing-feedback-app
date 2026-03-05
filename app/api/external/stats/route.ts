import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import type { ExternalStats } from "@/lib/external/types";

/**
 * GET /api/external/stats
 *
 * Returns aggregate statistics about feedback across all platforms.
 * Optionally filter by platform using the `platform` query parameter.
 *
 * Query Parameters:
 * - platform (optional): Platform slug to filter stats
 *
 * Authentication:
 * - Requires X-API-Key header
 *
 * Response:
 * - 200: ExternalStats object with aggregated data
 * - 401: Missing or invalid API key
 * - 500: Server error
 */
export async function GET(request: Request) {
  // Validate API key first
  const keyError = requireApiKey(request);
  if (keyError) return keyError;

  try {
    // Parse optional platform filter from query params
    const { searchParams } = new URL(request.url);
    const platform = searchParams.get("platform");

    // Build base where clause for filtering
    const baseWhere = platform ? { platform: { slug: platform } } : {};

    // Execute all queries in parallel for performance
    const [
      totalFeedback,
      byTypeRaw,
      byStatusRaw,
      platformsWithCounts,
      recentActivityCount,
      topByVotes,
    ] = await Promise.all([
      // Total feedback count
      prisma.feedback.count({ where: baseWhere }),

      // Count by type
      prisma.feedback.groupBy({
        by: ["type"],
        where: baseWhere,
        _count: { _all: true },
      }),

      // Count by status
      prisma.feedback.groupBy({
        by: ["status"],
        where: baseWhere,
        _count: { _all: true },
      }),

      // Platforms with total and open counts
      prisma.platform.findMany({
        select: {
          name: true,
          slug: true,
          _count: { select: { feedback: true } },
          feedback: {
            where: {
              status: {
                notIn: ["COMPLETED", "DECLINED", "FIXED", "SHIPPED", "NOT_A_BUG"],
              },
            },
            select: { id: true },
          },
        },
        orderBy: { name: "asc" },
      }),

      // Recent activity count (last 7 days)
      prisma.feedback.count({
        where: {
          ...baseWhere,
          OR: [
            {
              createdAt: {
                gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
              },
            },
            {
              comments: {
                some: {
                  createdAt: {
                    gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
                  },
                },
              },
            },
          ],
        },
      }),

      // Top 5 by vote score
      prisma.feedback.findMany({
        where: baseWhere,
        orderBy: { voteScore: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          voteScore: true,
          status: true,
          platform: { select: { slug: true } },
        },
      }),
    ]);

    // Transform groupBy results into Record<string, number>
    const byType: Record<string, number> = {};
    for (const item of byTypeRaw) {
      byType[item.type] = item._count._all;
    }

    const byStatus: Record<string, number> = {};
    for (const item of byStatusRaw) {
      byStatus[item.status] = item._count._all;
    }

    // Transform platform data
    const byPlatform: Record<
      string,
      { name: string; count: number; openCount: number }
    > = {};
    for (const p of platformsWithCounts) {
      byPlatform[p.slug] = {
        name: p.name,
        count: p._count.feedback,
        openCount: p.feedback.length,
      };
    }

    // Build the stats response
    const stats: ExternalStats = {
      totalFeedback,
      byType,
      byStatus,
      byPlatform,
      recentActivityCount,
      topByVotes: topByVotes.map((f) => ({
        id: f.id,
        title: f.title,
        voteScore: f.voteScore,
        platformSlug: f.platform.slug,
        status: f.status,
      })),
    };

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching external stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch statistics" },
      { status: 500 }
    );
  }
}
