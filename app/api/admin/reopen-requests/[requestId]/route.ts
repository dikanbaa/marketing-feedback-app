import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { REOPEN_TARGET_STATUS } from "@/lib/feedback/reopen";
import { getFeedbackRecipientIds } from "@/lib/notifications/recipients";
import { reviewReopenRequestSchema } from "@/lib/validations/schemas";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ requestId: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { requestId } = await params;

  const json = await req.json().catch(() => null);
  const parsed = reviewReopenRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const reopenRequest = await prisma.reopenRequest.findUnique({
    where: { id: requestId },
    include: {
      feedback: { select: { id: true, authorId: true, status: true } },
    },
  });

  if (!reopenRequest) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (reopenRequest.status !== "PENDING") {
    return NextResponse.json(
      { error: "already_reviewed", message: "This request has already been reviewed" },
      { status: 400 }
    );
  }

  const isApproval = parsed.data.action === "approve";
  const newStatus = isApproval ? "APPROVED" : "REJECTED";

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.reopenRequest.update({
      where: { id: requestId },
      data: {
        status: newStatus,
        reviewedAt: new Date(),
        reviewedById: session.user.id,
      },
    });

    if (isApproval) {
      await tx.feedback.update({
        where: { id: reopenRequest.feedbackId },
        data: { status: REOPEN_TARGET_STATUS, resolvedAt: null },
      });
    }

    const recipientIds = await getFeedbackRecipientIds(tx, {
      feedbackId: reopenRequest.feedbackId,
      authorId: reopenRequest.feedback.authorId,
      actorUserId: session.user.id,
    });

    const allRecipients = Array.from(
      new Set([reopenRequest.requesterId, ...recipientIds])
    ).filter((id) => id !== session.user.id);

    if (allRecipients.length > 0) {
      await tx.notification.createMany({
        data: allRecipients.map((userId) => ({
          userId,
          feedbackId: reopenRequest.feedbackId,
          type: NotificationType.REOPEN_REQUEST,
        })),
      });
    }

    return result;
  });

  return NextResponse.json(updated);
}
