import { NextResponse } from "next/server";

import { createAuthedJsonRoute } from "@/lib/api/create-route";
import { prisma } from "@/lib/db";
import { detectDuplicates } from "@/lib/llm/duplicate-detection";
import { llmDuplicatesBodySchema } from "@/lib/validations/schemas";

export const runtime = "nodejs";

export const POST = createAuthedJsonRoute({
  schema: llmDuplicatesBodySchema,
  handler: async ({ input }) => {
    const platform = await prisma.platform.findUnique({
      where: { slug: input.platformSlug },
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
      title: input.title,
      description: input.description,
      candidates,
    });

    const byId = new Map(candidates.map((c) => [c.id, c]));
    return {
      duplicates: duplicates
        .map((d) => {
          const c = byId.get(d.id);
          if (!c) return null;
          return {
            id: d.id,
            title: c.title,
            description: c.description,
            confidence: d.confidence,
            reason: d.reason,
          };
        })
        .filter(Boolean),
    };
  },
});

