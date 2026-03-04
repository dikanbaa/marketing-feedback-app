import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status") ?? "PENDING";

  const where =
    statusFilter === "all"
      ? {}
      : { status: statusFilter as "PENDING" | "APPROVED" | "REJECTED" };

  const reopenRequests = await prisma.reopenRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      feedback: {
        select: {
          id: true,
          title: true,
          status: true,
          platform: { select: { name: true, slug: true } },
        },
      },
      requester: { select: { name: true, email: true } },
      reviewedBy: { select: { name: true, email: true } },
    },
  });

  return NextResponse.json({ reopenRequests });
}
