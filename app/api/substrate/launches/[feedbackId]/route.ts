import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";

type RouteContext = { params: Promise<{ feedbackId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { feedbackId } = await params;

  const launches = await prisma.substrateLaunch.findMany({
    where: { feedbackId },
    orderBy: { launchedAt: "desc" },
    select: {
      id: true,
      feedbackId: true,
      redirectUrl: true,
      launchedBy: true,
      launchedAt: true,
    },
  });

  return NextResponse.json({ launches });
}
