import { NextResponse } from "next/server";
import { NotificationType } from "@prisma/client";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { isTerminalStatus, isWithinReopenWindow } from "@/lib/feedback/reopen";
import { createReopenRequestSchema } from "@/lib/validations/schemas";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id: feedbackId } = await params;

  const json = await req.json().catch(() => null);
  const parsed = createReopenRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: {
      id: true,
      status: true,
      resolvedAt: true,
      updatedAt: true,
      authorId: true,
    },
  });

  if (!feedback) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (!isTerminalStatus(feedback.status)) {
    return NextResponse.json(
      { error: "not_terminal", message: "Item is not in a resolved status" },
      { status: 400 }
    );
  }

  if (!isWithinReopenWindow(feedback.resolvedAt, feedback.updatedAt)) {
    return NextResponse.json(
      { error: "window_expired", message: "Reopen request window has expired" },
      { status: 400 }
    );
  }

  const hasCommented = await prisma.comment.findFirst({
    where: { feedbackId, userId: session.user.id },
    select: { id: true },
  });

  const isAuthor = feedback.authorId === session.user.id;

  if (!hasCommented && !isAuthor) {
    return NextResponse.json(
      { error: "not_commenter", message: "Only commenters or the author can request a reopen" },
      { status: 403 }
    );
  }

  const existingPending = await prisma.reopenRequest.findFirst({
    where: { feedbackId, requesterId: session.user.id, status: "PENDING" },
    select: { id: true },
  });

  if (existingPending) {
    return NextResponse.json(
      { error: "already_pending", message: "You already have a pending reopen request" },
      { status: 409 }
    );
  }

  const reopenRequest = await prisma.$transaction(async (tx) => {
    const created = await tx.reopenRequest.create({
      data: {
        feedbackId,
        requesterId: session.user.id,
        reason: parsed.data.reason,
      },
    });

    const admins = await tx.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true },
    });

    const adminIds = admins
      .map((a) => a.id)
      .filter((id) => id !== session.user.id);

    if (adminIds.length > 0) {
      await tx.notification.createMany({
        data: adminIds.map((userId) => ({
          userId,
          feedbackId,
          type: NotificationType.REOPEN_REQUEST,
        })),
      });
    }

    return created;
  });

  return NextResponse.json(reopenRequest, { status: 201 });
}
