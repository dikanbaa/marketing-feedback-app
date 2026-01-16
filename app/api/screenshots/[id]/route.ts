import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const screenshot = await prisma.screenshot.findUnique({
    where: { id },
    select: { data: true, mimeType: true, filename: true },
  });

  if (!screenshot) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(screenshot.data, {
    headers: {
      "Content-Type": screenshot.mimeType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
