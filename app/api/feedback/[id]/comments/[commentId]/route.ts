import { NextResponse } from "next/server";
import { z } from "zod";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { commentContentSchema } from "@/lib/validations/schemas";

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

const updateCommentSchema = z.object({
  content: commentContentSchema,
});

type RouteParams = { params: Promise<{ id: string; commentId: string }> };

export async function PATCH(req: Request, { params }: RouteParams) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id: feedbackId, commentId } = await params;

  const json = await req.json().catch(() => null);
  const parsed = updateCommentSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, userId: true, feedbackId: true, createdAt: true },
  });

  if (!comment || comment.feedbackId !== feedbackId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (comment.userId !== session.user.id) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const elapsed = Date.now() - new Date(comment.createdAt).getTime();
  if (elapsed > EDIT_WINDOW_MS) {
    return NextResponse.json(
      { error: "edit_window_expired", message: "Comments can only be edited within 24 hours of posting" },
      { status: 403 },
    );
  }

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content: parsed.data.content, editedAt: new Date() },
    select: {
      id: true,
      content: true,
      editedAt: true,
      updatedAt: true,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id: feedbackId, commentId } = await params;

  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    select: { id: true, userId: true, feedbackId: true },
  });

  if (!comment || comment.feedbackId !== feedbackId) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const isAuthor = comment.userId === session.user.id;
  const isAdmin = session.user.role === "ADMIN";

  if (!isAuthor && !isAdmin) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  await prisma.comment.delete({ where: { id: commentId } });

  return NextResponse.json({ ok: true });
}
