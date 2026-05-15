/**
 * MCP Audit Logger.
 *
 * Privacy contract (security-critical, regulated domain):
 *   - Full IP and User-Agent NEVER touch the database. Truncated at write time
 *     (IPv4 → /24, IPv6 → first 3 hextets, UA → 64 chars).
 *   - Tool input/output payloads are NEVER stored. Only outcome + latency.
 *   - Token VALUES are not visible to this module — only opaque tokenIds.
 *
 * Resilience contract (security-critical):
 *   - `recordCall` MUST NOT throw. DB failures degrade to a console.error.
 *   - `withAudit` success path: audit write is fire-and-forget.
 *   - `withAudit` error path: audit write is awaited before re-throw, so the
 *     row exists even if the route handler aborts.
 */
import { prisma } from "@/lib/db";
import type { McpAuditOutcome } from "@prisma/client";
import type { Scope } from "@/lib/mcp/scopes";
import type { McpErrorCode } from "@/lib/mcp/errors";

export type AuditCallArgs = {
  tokenId: string | null;
  userId: string;
  toolName: string;
  scope: Scope;
  outcome: McpAuditOutcome;
  errorCode?: McpErrorCode | string | null;
  latencyMs: number;
  ip?: string;
  userAgent?: string;
};

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_HEXTET_RE = /^[0-9a-fA-F]{1,4}$/;
const UA_MAX_LEN = 64;

export function truncateIp(ip: string | undefined): string {
  if (!ip || typeof ip !== "string") return "unknown";
  const trimmed = ip.trim();
  if (trimmed.length === 0) return "unknown";

  const v4 = IPV4_RE.exec(trimmed);
  if (v4) {
    const octets = [v4[1], v4[2], v4[3], v4[4]].map((s) => Number(s));
    if (octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
      return `${octets[0]}.${octets[1]}.${octets[2]}.0`;
    }
    return "unknown";
  }

  if (trimmed.includes(":")) {
    const parts = trimmed.split(":");
    const hextets: string[] = [];
    for (const part of parts) {
      if (hextets.length >= 3) break;
      if (part === "") continue;
      if (!IPV6_HEXTET_RE.test(part)) return "unknown";
      hextets.push(part);
    }
    if (hextets.length === 0) return "unknown";
    return `${hextets.join(":")}::`;
  }

  return "unknown";
}

export function truncateUserAgent(ua: string | undefined): string {
  if (!ua || typeof ua !== "string") return "unknown";
  if (ua.length === 0) return "unknown";
  return ua.slice(0, UA_MAX_LEN);
}

const ERROR_CODE_TO_OUTCOME: Record<McpErrorCode, McpAuditOutcome> = {
  unauthorized: "DENIED_AUTH",
  scope_denied: "DENIED_SCOPE",
  admin_required: "DENIED_SCOPE",
  rate_limited: "DENIED_RATE",
  validation_failed: "INVALID_INPUT",
  comment_too_long: "INVALID_INPUT",
  mention_limit_exceeded: "INVALID_INPUT",
  self_vote_not_allowed: "INVALID_INPUT",
  already_voted: "INVALID_INPUT",
  already_watching: "INVALID_INPUT",
  not_watching: "INVALID_INPUT",
  not_found: "INVALID_INPUT",
  downstream_error: "DOWNSTREAM_ERROR",
};

export function errorCodeToOutcome(code: McpErrorCode): McpAuditOutcome {
  return ERROR_CODE_TO_OUTCOME[code] ?? "DOWNSTREAM_ERROR";
}

export async function recordCall(args: AuditCallArgs): Promise<void> {
  try {
    await prisma.mcpAuditLog.create({
      data: {
        tokenId: args.tokenId,
        userId: args.userId,
        toolName: args.toolName,
        scope: args.scope,
        outcome: args.outcome,
        errorCode: args.errorCode ?? null,
        latencyMs: args.latencyMs,
        ipPrefix: truncateIp(args.ip),
        userAgentPrefix: truncateUserAgent(args.userAgent),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[mcp-audit] failed to record call", {
      tokenId: args.tokenId,
      userId: args.userId,
      toolName: args.toolName,
      error: message,
    });
  }
}

export async function withAudit<T>(
  args: Omit<AuditCallArgs, "outcome" | "errorCode" | "latencyMs"> & {
    handler: () => Promise<T>;
    resolveOutcome?: (err: unknown) => {
      outcome: McpAuditOutcome;
      errorCode?: string;
    };
  },
): Promise<T> {
  const { handler, resolveOutcome, ...base } = args;
  const start = Date.now();
  try {
    const value = await handler();
    void recordCall({
      ...base,
      outcome: "SUCCESS",
      latencyMs: Date.now() - start,
    });
    return value;
  } catch (err) {
    const resolved = resolveOutcome?.(err) ?? {
      outcome: "DOWNSTREAM_ERROR" as McpAuditOutcome,
    };
    await recordCall({
      ...base,
      outcome: resolved.outcome,
      errorCode: resolved.errorCode ?? null,
      latencyMs: Date.now() - start,
    });
    throw err;
  }
}
