import { NextResponse } from "next/server";
import type { McpAuditOutcome, Prisma } from "@prisma/client";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { TOOL_SCOPES } from "@/lib/mcp/scopes";

export const dynamic = "force-dynamic";

const OUTCOMES = new Set<McpAuditOutcome>([
  "SUCCESS",
  "DENIED_AUTH",
  "DENIED_SCOPE",
  "DENIED_RATE",
  "INVALID_INPUT",
  "DOWNSTREAM_ERROR",
]);

const RANGE_PRESETS = new Set(["24h", "7d", "30d", "custom"]);
const MAX_EXPORT_ROWS = 10_000;

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (s.includes(",") || s.includes("\n") || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const userTerm = (searchParams.get("user") ?? "").trim();
  const tool = searchParams.get("tool") ?? "";
  const outcomeRaw = searchParams.get("outcome") ?? "";
  const range = searchParams.get("range") ?? "7d";

  const where: Prisma.McpAuditLogWhereInput = {};

  if (tool && tool in TOOL_SCOPES) where.toolName = tool;
  if (OUTCOMES.has(outcomeRaw as McpAuditOutcome)) {
    where.outcome = outcomeRaw as McpAuditOutcome;
  }
  if (userTerm.length > 0) {
    where.user = {
      OR: [
        { name: { contains: userTerm, mode: "insensitive" } },
        { email: { contains: userTerm, mode: "insensitive" } },
      ],
    };
  }

  const safeRange = RANGE_PRESETS.has(range) ? range : "7d";
  let start: Date | undefined;
  let end: Date | undefined;
  if (safeRange === "custom") {
    start = parseDate(searchParams.get("from"));
    end = parseDate(searchParams.get("to"));
  } else {
    end = new Date();
    start = new Date(end);
    if (safeRange === "24h") start.setHours(start.getHours() - 24);
    else if (safeRange === "7d") start.setDate(start.getDate() - 7);
    else if (safeRange === "30d") start.setDate(start.getDate() - 30);
  }
  if (start || end) {
    where.createdAt = {};
    if (start) where.createdAt.gte = start;
    if (end) where.createdAt.lte = end;
  }

  const rows = await prisma.mcpAuditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: MAX_EXPORT_ROWS,
    include: {
      user: { select: { id: true, name: true, email: true } },
      token: { select: { prefix: true, name: true } },
    },
  });

  const header = [
    "createdAt",
    "userId",
    "userName",
    "userEmail",
    "tokenPrefix",
    "tokenName",
    "toolName",
    "scope",
    "outcome",
    "errorCode",
    "latencyMs",
    "ipPrefix",
    "userAgentPrefix",
  ];

  const lines: string[] = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.createdAt.toISOString(),
        r.userId,
        r.user.name ?? "",
        r.user.email ?? "",
        r.token?.prefix ?? "",
        r.token?.name ?? "",
        r.toolName,
        r.scope,
        r.outcome,
        r.errorCode ?? "",
        r.latencyMs,
        r.ipPrefix,
        r.userAgentPrefix,
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  const body = lines.join("\n");
  const filename = `mcp-audit-${new Date().toISOString().slice(0, 10)}.csv`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
