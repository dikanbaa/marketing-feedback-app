"use server";

/**
 * Server actions for /settings/integrations.
 *
 * `mintTokenAction` is the ONLY surface that returns a full token. The
 * full token transits the server-action response and is held ONLY in the
 * client component's transient state for the duration of the dialog.
 *
 * Hard contract:
 * - The full token is NEVER persisted in cookies, localStorage, sessionStorage,
 *   or URL params. The dialog wipes it on close.
 * - The full token is NEVER logged. We do not console.log/info/error the
 *   `fullToken` field anywhere in this module.
 */
import { revalidatePath } from "next/cache";
import type { McpAuditLog } from "@prisma/client";
import { z } from "zod";

import { requireSession } from "@/lib/authz";
import * as tokenService from "@/lib/mcp/token-service";
import { mintToken, type TokenSummary } from "@/lib/mcp/token-service";
import { SCOPES, type Scope } from "@/lib/mcp/scopes";

const EXPIRY_DAYS_OPTIONS = [30, 60, 90] as const;
const NEVER_EXPIRES = "never" as const;
const DAY_MS = 86_400_000;

const mintSchema = z
  .object({
    name: z.string().min(1).max(64),
    scopes: z.array(z.enum(SCOPES)).min(1),
    expiresInDays: z.union([
      z
        .number()
        .int()
        .refine(
          (v) => (EXPIRY_DAYS_OPTIONS as readonly number[]).includes(v),
          "expiresInDays must be 30, 60, 90, or 'never'"
        ),
      z.literal(NEVER_EXPIRES),
    ]),
  })
  .strict();

export type SerializedMintedToken = {
  id: string;
  name: string;
  prefix: string;
  last4: string;
  scopes: Scope[];
  expiresAtIso: string | null;
  createdAtIso: string;
};

export type MintTokenActionResult =
  | {
      success: true;
      token: SerializedMintedToken;
      fullToken: string;
      baseUrl: string;
    }
  | { success: false; error: string };

function serialize(token: TokenSummary): SerializedMintedToken {
  return {
    id: token.id,
    name: token.name,
    prefix: token.prefix,
    last4: token.last4,
    scopes: token.scopes,
    expiresAtIso: token.expiresAt ? token.expiresAt.toISOString() : null,
    createdAtIso: token.createdAt.toISOString(),
  };
}

export async function mintTokenAction(input: {
  name: string;
  scopes: Scope[];
  expiresInDays: number | "never";
}): Promise<MintTokenActionResult> {
  const session = await requireSession();
  if (!session?.user?.id) {
    return { success: false, error: "unauthorized" };
  }

  const parsed = mintSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "invalid_input" };
  }

  const expiresAtIso =
    parsed.data.expiresInDays === NEVER_EXPIRES
      ? null
      : new Date(Date.now() + parsed.data.expiresInDays * DAY_MS).toISOString();

  try {
    const result = await mintToken({
      userId: session.user.id,
      name: parsed.data.name,
      scopes: parsed.data.scopes as Scope[],
      expiresAtIso,
    });

    revalidatePath("/settings/integrations");

    return {
      success: true,
      token: serialize(result.token),
      fullToken: result.fullToken,
      baseUrl: process.env.NEXTAUTH_URL ?? "",
    };
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "unknown_error";
    return { success: false, error: message };
  }
}

export type RevokeTokenResult = { success: boolean; error?: string };

/**
 * Revoke a Personal Access Token owned by the current user.
 *
 * Security boundary: `tokenService.revokeToken` filters by `userId`, so a
 * caller can never revoke another user's token even if they craft an
 * arbitrary `tokenId`. This action only forwards the session user id; it
 * never reads `userId` from input.
 *
 * Idempotent: revoking an already-revoked or unknown token returns success
 * silently (the underlying `updateMany` is a no-op).
 */
export async function revokeTokenAction(input: {
  tokenId: string;
}): Promise<RevokeTokenResult> {
  const session = await requireSession();

  if (!input?.tokenId || typeof input.tokenId !== "string") {
    return { success: false, error: "invalid_input" };
  }

  try {
    await tokenService.revokeToken({
      userId: session.user.id,
      tokenId: input.tokenId,
    });
    revalidatePath("/settings/integrations");
    return { success: true };
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "unknown_error";
    console.error("[integrations] revokeTokenAction failed", {
      userId: session.user.id,
      tokenId: input.tokenId,
      error: message,
    });
    return { success: false, error: message };
  }
}

/**
 * Read the most recent audit log rows for a single token owned by the caller.
 *
 * Cross-user isolation is enforced inside `tokenService.getTokenAuditPeek`
 * (both `tokenId` AND `userId` are in the WHERE clause). This action only
 * forwards the caller's session id; it never reads `userId` from input.
 *
 * Returns an empty array on any failure mode (cross-user attempt, unknown
 * token, db error) so the UI does not leak existence signals.
 */
export async function getTokenAuditAction(input: {
  tokenId: string;
  limit?: number;
}): Promise<McpAuditLog[]> {
  const session = await requireSession();

  if (!input?.tokenId || typeof input.tokenId !== "string") {
    return [];
  }

  try {
    return await tokenService.getTokenAuditPeek({
      userId: session.user.id,
      tokenId: input.tokenId,
      limit: input.limit ?? 25,
    });
  } catch (err) {
    const message =
      err instanceof Error && err.message ? err.message : "unknown_error";
    console.error("[integrations] getTokenAuditAction failed", {
      userId: session.user.id,
      tokenId: input.tokenId,
      error: message,
    });
    return [];
  }
}
