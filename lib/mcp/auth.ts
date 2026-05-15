/**
 * MCP Personal Access Token (PAT) auth resolver — security perimeter.
 *
 * Security contract:
 *   - Bearer-only. We read the `Authorization` header and require the
 *     `Bearer ` scheme prefix. Substrate's header (handled in
 *     `lib/api/validate-api-key.ts`) is a separate flow and not consulted.
 *   - Verification order is fixed: header → parse → checksum → prefix lookup
 *     → timing-safe full-hash compare. Each step is cheap; checksum gates the
 *     DB round-trip so malformed tokens never touch Postgres.
 *   - Hash compare uses `crypto.timingSafeEqual` on equal-length Buffers.
 *     `===` is forbidden — it leaks a per-byte timing signal.
 *   - For `feedback:admin`, we re-fetch `User.role` from the DB on every call
 *     (mirrors `lib/authz.ts:5-23`). The role baked into the token is never
 *     trusted: an admin could be downgraded after the token was minted.
 *
 * Privacy contract:
 *   - Logs NEVER include the raw token, the raw `Authorization` header, full
 *     IP, or full User-Agent. Only `tokenId` (opaque), error category, and a
 *     scrubbed message string are emitted, always via `console.error`.
 *   - `touchToken` truncates IPv4 to /24 and IPv6 to /48 before write, mirrors
 *     the audit logger's privacy posture (`lib/mcp/audit.ts`).
 *
 * Pure-ish: depends on `node:crypto` and `prisma` from `@/lib/db`.
 */
import * as crypto from "node:crypto";
import type { PersonalAccessToken, User } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  getPrefix,
  hashToken,
  parseToken,
  verifyChecksum,
} from "@/lib/mcp/tokens";
import { hasAllScopes, type Scope } from "@/lib/mcp/scopes";
import { mcpError, type McpErrorPayload } from "@/lib/mcp/errors";

const BEARER_PREFIX = "Bearer ";

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV6_HEXTET_RE = /^[0-9a-fA-F]{1,4}$/;
const UA_MAX_LEN = 255;

export type ResolvedAuth = {
  token: PersonalAccessToken;
  user: User;
  scopes: Scope[];
};

export type AuthResult = ResolvedAuth | { error: McpErrorPayload };

export type RequireScopesResult =
  | { ok: true; auth: ResolvedAuth }
  | { ok: false; error: McpErrorPayload };

function isError(result: AuthResult): result is { error: McpErrorPayload } {
  return (result as { error?: McpErrorPayload }).error !== undefined;
}

/**
 * Constant-time hex string comparison.
 *
 * Both inputs come from `hashToken()` so they are always 64-char SHA-256 hex,
 * but we still defend against length mismatch (which would throw inside
 * `timingSafeEqual`). On length mismatch we return false WITHOUT calling
 * `timingSafeEqual` — never short-circuit on the value itself.
 */
function timingSafeHexEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "hex");
  const bBuf = Buffer.from(b, "hex");
  if (aBuf.length === 0 || bBuf.length === 0) return false;
  if (aBuf.length !== bBuf.length) return false;
  try {
    return crypto.timingSafeEqual(aBuf, bBuf);
  } catch {
    return false;
  }
}

/**
 * Resolve a PAT from a `Request` to `{ token, user, scopes }` or `{ error }`.
 *
 * Verification order is fixed and tested:
 *   1. Header present and starts with `Bearer ` (case-sensitive per RFC 6750)
 *   2. Token parses (`parseToken` rejects malformed shape)
 *   3. Checksum verifies (`verifyChecksum`)
 *   4. Prefix exists in DB AND token is not revoked AND not expired
 *   5. Stored `tokenHash` matches `hashToken(fullToken)` via timingSafeEqual
 *   6. User row is present (relation could be null after a Cascade delete race)
 *
 * Any failure returns `mcpError("unauthorized")`. The unauthorized payload is
 * intentionally identical for every failure mode — clients cannot distinguish
 * "wrong prefix" from "wrong hash" from "expired" from "revoked", which would
 * otherwise be a confused-deputy oracle.
 */
export async function resolvePersonalAccessToken(
  req: Request,
): Promise<AuthResult> {
  const header = req.headers.get("Authorization");
  if (!header || !header.startsWith(BEARER_PREFIX)) {
    return { error: mcpError("unauthorized") };
  }

  const fullToken = header.slice(BEARER_PREFIX.length);
  if (fullToken.length === 0) {
    return { error: mcpError("unauthorized") };
  }

  const parsed = parseToken(fullToken);
  if (!parsed) {
    return { error: mcpError("unauthorized") };
  }

  if (!verifyChecksum(parsed)) {
    return { error: mcpError("unauthorized") };
  }

  const prefix = getPrefix(fullToken);

  const row = await prisma.personalAccessToken.findFirst({
    where: {
      prefix,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    include: { user: true },
  });

  if (!row) {
    return { error: mcpError("unauthorized") };
  }

  const expectedHash = hashToken(fullToken);
  if (!timingSafeHexEqual(expectedHash, row.tokenHash)) {
    return { error: mcpError("unauthorized") };
  }

  // The Prisma include type is `{ user: User }` (relation is required), but at
  // runtime the row could have a stale FK if a Cascade race occurred. Defend.
  const user = (row as PersonalAccessToken & { user: User | null }).user;
  if (!user) {
    return { error: mcpError("unauthorized") };
  }

  // Strip the include before returning so callers don't accidentally rely on
  // the relation field being present.
  const { user: _included, ...token } = row as PersonalAccessToken & {
    user: User;
  };

  return {
    token: token as PersonalAccessToken,
    user,
    scopes: token.scopes as Scope[],
  };
}

/**
 * Gate a resolved auth result by a list of required scopes.
 *
 * Three outcomes:
 *   - `error` already on the resolution → propagate as-is.
 *   - Granted scopes don't ⊇ required → `scope_denied`.
 *   - `feedback:admin` is required → re-read `User.role` from DB; reject as
 *     `admin_required` if the live role is not `ADMIN`. NEVER trust the role
 *     field on the user object passed in — it could be stale by hours or days.
 *
 * The admin re-check is a single `select { role }` — no joins, no extra reads.
 */
export async function requireScopes(
  authResult: AuthResult,
  required: Scope[],
): Promise<RequireScopesResult> {
  if (isError(authResult)) {
    return { ok: false, error: authResult.error };
  }

  if (!hasAllScopes(authResult.scopes, required)) {
    return { ok: false, error: mcpError("scope_denied") };
  }

  if (required.includes("feedback:admin")) {
    const fresh = await prisma.user.findUnique({
      where: { id: authResult.user.id },
      select: { role: true },
    });
    if (!fresh || fresh.role !== "ADMIN") {
      return { ok: false, error: mcpError("admin_required") };
    }
  }

  return { ok: true, auth: authResult };
}

/**
 * Truncate an IP address for privacy-preserving logging.
 *
 * IPv4 → first 3 octets, last set to 0 (/24).
 * IPv6 → first 3 hextets followed by `::` (/48 boundary, approximate).
 * Anything else → `"unknown"`.
 */
function truncateIp(ip: string | undefined): string {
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

function truncateUserAgent(ua: string | undefined): string {
  if (!ua || typeof ua !== "string") return "unknown";
  if (ua.length === 0) return "unknown";
  return ua.slice(0, UA_MAX_LEN);
}

/**
 * Best-effort update of `lastUsedAt`/`lastUsedIp`/`lastUsedUserAgent`.
 *
 * Fire-and-forget by contract — the auth flow MUST NOT wait on this and MUST
 * NOT fail if the write errors. On failure we log a structured `console.error`
 * with the tokenId only — never the raw token, raw IP, or raw UA.
 */
export async function touchToken(
  tokenId: string,
  ip: string | undefined,
  userAgent: string | undefined,
): Promise<void> {
  try {
    await prisma.personalAccessToken.update({
      where: { id: tokenId },
      data: {
        lastUsedAt: new Date(),
        lastUsedIp: truncateIp(ip),
        lastUsedUserAgent: truncateUserAgent(userAgent),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    console.error("[mcp-auth] touchToken failed", { tokenId, error: message });
  }
}
