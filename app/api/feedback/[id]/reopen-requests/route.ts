import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id: feedbackId } = await params;

  const feedback = await prisma.feedback.findUnique({
    where: { id: feedbackId },
    select: { id: true },
  });

  if (!feedback) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const reopenRequests = await prisma.reopenRequest.findMany({
    where: { feedbackId },
    orderBy: { createdAt: "desc" },
    include: {
      requester: { select: { name: true, email: true } },
      reviewedBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ reopenRequests });
}
