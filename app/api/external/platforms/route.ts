import { NextResponse } from "next/server";
import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import { ExternalPlatform } from "@/lib/external/types";

/**
 * GET /api/external/platforms
 *
 * Returns all platforms with feedback counts and service status.
 * Requires API key authentication via X-API-Key header.
 *
 * @returns Array of ExternalPlatform objects ordered by name
 */
export async function GET(request: Request) {
  const keyError = requireApiKey(request);
  if (keyError) return keyError;

  try {
    const platforms = await prisma.platform.findMany({
      orderBy: { name: "asc" },
      include: {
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
      },
    });

    const result: ExternalPlatform[] = platforms.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      serviceStatus: p.serviceStatus,
      feedbackCount: p._count.feedback,
      openCount: p.feedback.length,
      color: p.color,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[external/platforms] Error fetching platforms:", error);
    return NextResponse.json(
      { error: "Failed to fetch platforms" },
      { status: 500 }
    );
  }
}
