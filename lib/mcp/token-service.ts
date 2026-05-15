/**
 * Personal Access Token (PAT) service — user-facing mint/list/revoke surface.
 *
 * Hard contract:
 * - Expiry cap when set: 90 days. `expiresAtIso: null` mints a non-expiring
 *   token; revocation is the only way to invalidate it.
 * - Cross-user isolation: every read/mutation filters by `userId` in the
 *   WHERE clause; one user can never touch another user's tokens.
 * - `tokenHash` is NEVER included in any returned shape — `toSummary` is a
 *   strict whitelist.
 * - Revoke uses `updateMany` (idempotent) — silently succeeds on no-op.
 *
 * Mirrors validation conventions from `lib/validations/schemas.ts`.
 */
import type { McpAuditLog, PersonalAccessToken } from "@prisma/client";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { SCOPES, type Scope } from "@/lib/mcp/scopes";
import { generateToken, getLast4 } from "@/lib/mcp/tokens";

export type TokenSummary = {
  id: string;
  name: string;
  prefix: string;
  last4: string;
  scopes: Scope[];
  expiresAt: Date | null;
  lastUsedAt: Date | null;
  createdAt: Date;
  revokedAt: Date | null;
};

export type MintTokenInput = {
  userId: string;
  name: string;
  scopes: Scope[];
  expiresAtIso: string | null;
};

export type MintedToken = {
  token: TokenSummary;
  fullToken: string; // ONLY exposed at mint; caller must show once + discard
};

export const TOKEN_EXPIRY_MAX_DAYS = 90;
export const TOKEN_EXPIRY_DEFAULT_DAYS = 30;
export const TOKEN_EXPIRY_MIN_DAYS = 1;
export const TOKEN_NAME_MAX = 64;
export const TOKEN_NAME_MIN = 1;

const DAY_MS = 86_400_000;
const REVOKED_RETENTION_DAYS = 30;
const AUDIT_PEEK_DEFAULT_LIMIT = 25;
const AUDIT_PEEK_MAX_LIMIT = 100;

const mintInputSchema = z.object({
  userId: z.string().min(1),
  name: z.string().min(TOKEN_NAME_MIN).max(TOKEN_NAME_MAX),
  scopes: z.array(z.enum(SCOPES)).min(1),
  expiresAtIso: z.string().datetime().nullable(),
});

/**
 * Strict whitelist mapper. Explicitly excludes `tokenHash`, `lastUsedIp`,
 * `lastUsedUserAgent`, `userId`, and `updatedAt` so callers never accidentally
 * leak an at-rest hash through API or UI surfaces.
 */
function toSummary(record: PersonalAccessToken): TokenSummary {
  return {
    id: record.id,
    name: record.name,
    prefix: record.prefix,
    last4: record.last4,
    scopes: record.scopes as Scope[],
    expiresAt: record.expiresAt,
    lastUsedAt: record.lastUsedAt,
    createdAt: record.createdAt,
    revokedAt: record.revokedAt,
  };
}

function tokenEnv(): "live" | "test" {
  return process.env.NODE_ENV === "test" ? "test" : "live";
}

/**
 * Mint a new PAT for `input.userId`.
 *
 * Validates name (1-64), scopes (subset of SCOPES, non-empty), and expiry.
 * When `expiresAtIso` is set it must be ≥ 1 day and ≤ 90 days from now.
 * When `expiresAtIso` is `null` the token never expires and can only be
 * invalidated by revocation. Returns the full token for one-time reveal.
 *
 * Throws:
 * - `Error("token_expiry_too_short")` when expiry < now + 1 day
 * - `Error("token_expiry_exceeds_cap")` when expiry > now + 90 days
 * - Zod validation errors for malformed inputs
 */
export async function mintToken(input: MintTokenInput): Promise<MintedToken> {
  const parsed = mintInputSchema.parse({
    userId: input.userId,
    name: input.name,
    scopes: input.scopes,
    expiresAtIso: input.expiresAtIso,
  });

  let expiresAt: Date | null = null;
  if (parsed.expiresAtIso !== null) {
    expiresAt = new Date(parsed.expiresAtIso);
    const now = Date.now();

    if (expiresAt.getTime() <= now + TOKEN_EXPIRY_MIN_DAYS * DAY_MS) {
      throw new Error("token_expiry_too_short");
    }
    if (expiresAt.getTime() > now + TOKEN_EXPIRY_MAX_DAYS * DAY_MS) {
      throw new Error("token_expiry_exceeds_cap");
    }
  }

  const generated = generateToken(tokenEnv());
  const last4 = getLast4(generated.fullToken);

  const record = await prisma.personalAccessToken.create({
    data: {
      userId: parsed.userId,
      tokenHash: generated.hash,
      prefix: generated.prefix,
      last4,
      name: parsed.name,
      scopes: parsed.scopes,
      expiresAt,
    },
  });

  return {
    token: toSummary(record),
    fullToken: generated.fullToken,
  };
}

/**
 * List the calling user's tokens (active + recently revoked).
 *
 * Tokens revoked more than 30 days ago are filtered out (soft-cleanup
 * display). They remain in the DB for audit history. Every row is mapped
 * through `toSummary` so `tokenHash` cannot leak.
 */
export async function listTokens(userId: string): Promise<TokenSummary[]> {
  const records = await prisma.personalAccessToken.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  const cutoff = Date.now() - REVOKED_RETENTION_DAYS * DAY_MS;
  return records
    .filter((r) => {
      if (r.revokedAt === null) return true;
      return r.revokedAt.getTime() >= cutoff;
    })
    .map(toSummary);
}

/**
 * Revoke a PAT — idempotent. Uses `updateMany` so a no-op (already revoked,
 * wrong owner, missing id) silently succeeds with zero rows updated.
 *
 * The `userId` filter is the cross-user security boundary: user A can never
 * revoke user B's token through this surface.
 */
export async function revokeToken(args: {
  userId: string;
  tokenId: string;
}): Promise<void> {
  await prisma.personalAccessToken.updateMany({
    where: {
      id: args.tokenId,
      userId: args.userId,
      revokedAt: null,
    },
    data: { revokedAt: new Date() },
  });
}

/**
 * Recent audit rows for a single token owned by `userId`.
 *
 * Both `tokenId` AND `userId` are in the WHERE clause — cross-user peek
 * is impossible. Returned rows are already privacy-truncated upstream
 * (T9 audit logger).
 */
export async function getTokenAuditPeek(args: {
  userId: string;
  tokenId: string;
  limit?: number;
}): Promise<McpAuditLog[]> {
  const requested = args.limit ?? AUDIT_PEEK_DEFAULT_LIMIT;
  const limit = Math.max(1, Math.min(requested, AUDIT_PEEK_MAX_LIMIT));

  return prisma.mcpAuditLog.findMany({
    where: {
      tokenId: args.tokenId,
      userId: args.userId,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
