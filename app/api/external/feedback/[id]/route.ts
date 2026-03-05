import { NextResponse } from "next/server";

import { requireApiKey } from "@/lib/api/validate-api-key";
import { prisma } from "@/lib/db";
import type { ExternalFeedbackDetail } from "@/lib/external/types";
import {
  toExternalFeedback,
  toExternalComment,
} from "@/lib/external/queries";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const keyError = requireApiKey(request);
  if (keyError) return keyError;

  try {
    const { id } = await params;

    const feedback = await prisma.feedback.findUnique({
      where: { id },
      include: {
        platform: { select: { name: true, slug: true } },
        author: { select: { name: true } },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            user: { select: { name: true } },
          },
        },
        feedbackLabels: { include: { label: { select: { name: true } } } },
        votes: { select: { createdAt: true } },
        _count: { select: { votes: true } },
        duplicateOf: { select: { id: true, title: true } },
      },
    });

    if (!feedback) {
      return NextResponse.json(
        { error: "Feedback not found" },
        { status: 404 }
      );
    }

    const detail: ExternalFeedbackDetail = {
      ...toExternalFeedback(feedback),
      comments: feedback.comments.map(toExternalComment),
      voteCount: feedback._count.votes,
      duplicateOfId: feedback.duplicateOf?.id ?? null,
    };

    return NextResponse.json(detail);
  } catch (error) {
    console.error("Error fetching feedback detail:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
