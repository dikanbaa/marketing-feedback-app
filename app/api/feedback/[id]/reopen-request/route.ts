import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { createReopenRequestCore } from "@/lib/feedback/reopen-core";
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

  try {
    const created = await createReopenRequestCore({
      userId: session.user.id,
      feedbackId,
      reason: parsed.data.reason,
    });

    const row = await prisma.reopenRequest.findUnique({
      where: { id: created.id },
    });

    return NextResponse.json(row, { status: 201 });
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "feedback_not_found") {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
      }
      if (err.message === "feedback_not_closed") {
        return NextResponse.json(
          { error: "not_terminal", message: "Item is not in a resolved status" },
          { status: 400 }
        );
      }
      if (err.message === "reopen_request_already_pending") {
        return NextResponse.json(
          { error: "already_pending", message: "You already have a pending reopen request" },
          { status: 409 }
        );
      }
    }
    throw err;
  }
}
