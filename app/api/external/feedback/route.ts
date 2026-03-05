import { NextResponse } from "next/server";

import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import type { PaginatedResponse, ExternalFeedbackItem } from "@/lib/external/types";
import { buildFeedbackWhere, toExternalFeedback } from "@/lib/external/queries";

/**
 * GET /api/external/feedback
 *
 * Lists and searches feedback items with pagination and filtering.
 * Requires X-API-Key header for authentication.
 *
 * Query parameters:
 * - platform: filter by platform slug
 * - type: filter by feedback type (BUG, FEATURE, IMPROVEMENT, SUCCESS, OTHER)
 * - status: filter by feedback status (NEW, UNDER_REVIEW, PLANNED, etc.)
 * - since: ISO date string - returns feedback updated/commented/voted on since this date
 * - search: text search in title and description
 * - page: page number (default: 1)
 * - limit: items per page (default: 50, max: 100)
 *
 * Returns: PaginatedResponse<ExternalFeedbackItem>
 */
export async function GET(request: Request) {
  // 1. API key authentication
  const keyError = requireApiKey(request);
  if (keyError) return keyError;

  try {
    // 2. Parse query parameters
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const platform = searchParams.get("platform") || undefined;
    const type = searchParams.get("type") || undefined;
    const status = searchParams.get("status") || undefined;
    const since = searchParams.get("since") || undefined;
    const search = searchParams.get("search") || undefined;

    const page = Math.max(parseInt(searchParams.get("page") || "1"), 1);
    const limit = Math.min(
      Math.max(parseInt(searchParams.get("limit") || "50"), 1),
      100
    );

    // 3. Build where clause
    const where = buildFeedbackWhere({ platform, type, status, since, search });

    // 4. Query feedback and total count in parallel
    const [feedbackItems, total] = await Promise.all([
      prisma.feedback.findMany({
        where,
        include: {
          platform: { select: { name: true, slug: true } },
          author: { select: { name: true } }, // NO email!
          feedbackLabels: { include: { label: { select: { name: true } } } },
          comments: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
          votes: { select: { createdAt: true }, orderBy: { createdAt: "desc" } },
        },
        orderBy: { updatedAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.feedback.count({ where }),
    ]);

    // 5. Map to external format (strips PII)
    const data = feedbackItems.map(toExternalFeedback);

    // 6. Build paginated response
    const response: PaginatedResponse<ExternalFeedbackItem> = {
      data,
      total,
      page,
      limit,
      hasMore: page * limit < total,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("[external/feedback] GET failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
