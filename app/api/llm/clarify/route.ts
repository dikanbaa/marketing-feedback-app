import { NextResponse } from "next/server";
import { z } from "zod";

import { auth } from "@/auth";
import { generateClarifyingQuestions, type ClarifyingQuestion } from "@/lib/llm/clarifying-questions";

export const runtime = "nodejs";

const bodySchema = z.object({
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

  const questions: ClarifyingQuestion[] = await generateClarifyingQuestions({
    title: parsed.data.title,
    description: parsed.data.description,
  });

  return NextResponse.json({ questions });
}
