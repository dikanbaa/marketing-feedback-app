import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ users: [] }, { status: 401 });
  }

  const users = await prisma.user.findMany({
    where: {
      name: { not: null },
    },
    select: {
      id: true,
      name: true,
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    users: users.filter((user) => Boolean(user.name)),
  });
}
