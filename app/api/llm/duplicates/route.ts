import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { detectDuplicates } from "@/lib/llm/duplicate-detection";

export const runtime = "nodejs";

const bodySchema = z.object({
  platformSlug: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const platform = await prisma.platform.findUnique({
    where: { slug: parsed.data.platformSlug },
    select: { id: true },
  });
  if (!platform) {
    return NextResponse.json({ error: "platform_not_found" }, { status: 404 });
  }

  const candidates = await prisma.feedback.findMany({
    where: { platformId: platform.id, duplicateOfId: null },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, title: true, description: true },
  });

  const duplicates = await detectDuplicates({
    title: parsed.data.title,
    description: parsed.data.description,
    candidates,
  });

  const byId = new Map(candidates.map((c) => [c.id, c]));
  return NextResponse.json({
    duplicates: duplicates
      .map((d) => {
        const c = byId.get(d.id);
        if (!c) return null;
        return { id: d.id, title: c.title, confidence: d.confidence, reason: d.reason };
      })
      .filter(Boolean),
  });
}

