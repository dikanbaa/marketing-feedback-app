import { beforeEach, describe, expect, it, vi } from "vitest";

type StoredToken = {
  id: string;
  userId: string;
  tokenHash: string;
  prefix: string;
  last4: string;
  name: string;
  scopes: string[];
  lastUsedAt: Date | null;
  lastUsedIp: string | null;
  lastUsedUserAgent: string | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type StoredAudit = {
  id: string;
  tokenId: string | null;
  userId: string;
  toolName: string;
  scope: string;
  outcome: "ALLOWED" | "DENIED" | "ERRORED";
  errorCode: string | null;
  latencyMs: number;
  ipPrefix: string;
  userAgentPrefix: string;
  createdAt: Date;
};

const tokenStore = new Map<string, StoredToken>();
const auditStore: StoredAudit[] = [];
let idCounter = 0;
const nextId = () => `tok_${(++idCounter).toString(36)}_${Date.now().toString(36)}`;

vi.mock("@/lib/db", () => ({
  prisma: {
    personalAccessToken: {
      create: vi.fn(async ({ data }: { data: Omit<StoredToken, "id" | "createdAt" | "updatedAt" | "lastUsedAt" | "lastUsedIp" | "lastUsedUserAgent" | "revokedAt"> }) => {
        const now = new Date();
        const record: StoredToken = {
          id: nextId(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          prefix: data.prefix,
          last4: data.last4,
          name: data.name,
          scopes: data.scopes,
          lastUsedAt: null,
          lastUsedIp: null,
          lastUsedUserAgent: null,
          expiresAt: data.expiresAt,
          revokedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        tokenStore.set(record.id, record);
        return record;
      }),
      findMany: vi.fn(
        async ({
          where,
          orderBy,
        }: {
          where?: { userId?: string };
          orderBy?: { createdAt?: "asc" | "desc" };
        }) => {
          let rows = Array.from(tokenStore.values());
          if (where?.userId) rows = rows.filter((r) => r.userId === where.userId);
          if (orderBy?.createdAt === "desc") {
            rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          } else if (orderBy?.createdAt === "asc") {
            rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
          }
          return rows;
        },
      ),
      updateMany: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string; userId?: string; revokedAt?: null };
          data: { revokedAt?: Date };
        }) => {
          let count = 0;
          for (const r of tokenStore.values()) {
            if (where.id !== undefined && r.id !== where.id) continue;
            if (where.userId !== undefined && r.userId !== where.userId) continue;
            if (where.revokedAt === null && r.revokedAt !== null) continue;
            if (data.revokedAt !== undefined) r.revokedAt = data.revokedAt;
            r.updatedAt = new Date();
            count += 1;
          }
          return { count };
        },
      ),
    },
    mcpAuditLog: {
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          take,
        }: {
          where: { tokenId?: string; userId?: string };
          orderBy?: { createdAt?: "asc" | "desc" };
          take?: number;
        }) => {
          let rows = auditStore.filter((a) => {
            if (where.tokenId !== undefined && a.tokenId !== where.tokenId) return false;
            if (where.userId !== undefined && a.userId !== where.userId) return false;
            return true;
          });
          if (orderBy?.createdAt === "desc") {
            rows = [...rows].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
          } else if (orderBy?.createdAt === "asc") {
            rows = [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
          }
          if (take !== undefined) rows = rows.slice(0, take);
          return rows;
        },
      ),
    },
  },
}));

import {
  getTokenAuditPeek,
  listTokens,
  mintToken,
  revokeToken,
} from "@/lib/mcp/token-service";

const DAY_MS = 86_400_000;
const isoIn = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString();

beforeEach(() => {
  tokenStore.clear();
  auditStore.length = 0;
  idCounter = 0;
});

describe("mintToken — round-trip and shape", () => {
  it("returns a full token with the pulse_pat_ prefix and a summary without tokenHash", async () => {
    const result = await mintToken({
      userId: "user-A",
      name: "claude-desktop",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    expect(result.fullToken).toMatch(/^pulse_pat_(live|test)_[0-9a-zA-Z]{32}_[0-9a-zA-Z]{4}$/);
    expect(result.token.id).toBeTruthy();
    expect(result.token.name).toBe("claude-desktop");
    expect(result.token.prefix).toHaveLength(16);
    expect(result.token.last4).toHaveLength(4);
    expect(result.token.scopes).toEqual(["feedback:read"]);
    expect(result.token.revokedAt).toBeNull();

    const json = JSON.stringify(result.token);
    expect(json).not.toContain("tokenHash");
    expect(json).not.toContain("lastUsedIp");
    expect(json).not.toContain("lastUsedUserAgent");
  });

  it("does not expose tokenHash via Object.keys", async () => {
    const { token } = await mintToken({
      userId: "user-A",
      name: "iter",
      scopes: ["feedback:read", "feedback:write"],
      expiresAtIso: isoIn(45),
    });
    expect(Object.keys(token)).not.toContain("tokenHash");
  });
});

describe("mintToken — expiry validation", () => {
  it("mints a non-expiring token when expiresAtIso is null", async () => {
    const minted = await mintToken({
      userId: "user-A",
      name: "no-expiry",
      scopes: ["feedback:read"],
      expiresAtIso: null,
    });
    expect(minted.token.expiresAt).toBeNull();
    expect(minted.fullToken).toMatch(/^pulse_pat_/);
  });

  it("rejects expiry 91 days in the future with token_expiry_exceeds_cap", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "too-long",
        scopes: ["feedback:read"],
        expiresAtIso: isoIn(91),
      }),
    ).rejects.toThrow("token_expiry_exceeds_cap");
  });

  it("rejects expiry exactly at the 90-day boundary plus 1 second", async () => {
    const justOverCap = new Date(Date.now() + 90 * DAY_MS + 1000).toISOString();
    await expect(
      mintToken({
        userId: "user-A",
        name: "boundary",
        scopes: ["feedback:read"],
        expiresAtIso: justOverCap,
      }),
    ).rejects.toThrow("token_expiry_exceeds_cap");
  });

  it("rejects expiry in the past", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "past",
        scopes: ["feedback:read"],
        expiresAtIso: isoIn(-5),
      }),
    ).rejects.toThrow();
  });

  it("rejects expiry under 1 day with token_expiry_too_short", async () => {
    const inOneHour = new Date(Date.now() + 3600_000).toISOString();
    await expect(
      mintToken({
        userId: "user-A",
        name: "too-short",
        scopes: ["feedback:read"],
        expiresAtIso: inOneHour,
      }),
    ).rejects.toThrow("token_expiry_too_short");
  });
});

describe("mintToken — Zod input validation", () => {
  it("rejects empty scopes array", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "no-scopes",
        scopes: [],
        expiresAtIso: isoIn(30),
      }),
    ).rejects.toThrow();
  });

  it("rejects invalid scope strings", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "bad-scope",
        scopes: ["feedback:nuke" as never],
        expiresAtIso: isoIn(30),
      }),
    ).rejects.toThrow();
  });

  it("rejects empty name", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "",
        scopes: ["feedback:read"],
        expiresAtIso: isoIn(30),
      }),
    ).rejects.toThrow();
  });

  it("rejects name over 64 characters", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "x".repeat(65),
        scopes: ["feedback:read"],
        expiresAtIso: isoIn(30),
      }),
    ).rejects.toThrow();
  });

  it("rejects empty userId", async () => {
    await expect(
      mintToken({
        userId: "",
        name: "anon",
        scopes: ["feedback:read"],
        expiresAtIso: isoIn(30),
      }),
    ).rejects.toThrow();
  });

  it("rejects malformed ISO date", async () => {
    await expect(
      mintToken({
        userId: "user-A",
        name: "junk-date",
        scopes: ["feedback:read"],
        expiresAtIso: "yesterday",
      }),
    ).rejects.toThrow();
  });
});

describe("listTokens — cross-user isolation", () => {
  it("user A's list does not show user B's tokens", async () => {
    await mintToken({
      userId: "user-A",
      name: "a-1",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });
    await mintToken({
      userId: "user-B",
      name: "b-1",
      scopes: ["feedback:write"],
      expiresAtIso: isoIn(30),
    });

    const aTokens = await listTokens("user-A");
    const bTokens = await listTokens("user-B");

    expect(aTokens).toHaveLength(1);
    expect(aTokens[0]?.name).toBe("a-1");
    expect(bTokens).toHaveLength(1);
    expect(bTokens[0]?.name).toBe("b-1");
  });

  it("excludes tokens revoked more than 30 days ago", async () => {
    const fresh = await mintToken({
      userId: "user-A",
      name: "fresh",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });
    const stale = await mintToken({
      userId: "user-A",
      name: "stale",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    const staleRow = tokenStore.get(stale.token.id)!;
    staleRow.revokedAt = new Date(Date.now() - 31 * DAY_MS);

    const list = await listTokens("user-A");
    expect(list.map((t) => t.id)).toContain(fresh.token.id);
    expect(list.map((t) => t.id)).not.toContain(stale.token.id);
  });

  it("includes tokens revoked within the 30-day window", async () => {
    const recent = await mintToken({
      userId: "user-A",
      name: "recent",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });
    const row = tokenStore.get(recent.token.id)!;
    row.revokedAt = new Date(Date.now() - 5 * DAY_MS);

    const list = await listTokens("user-A");
    expect(list.map((t) => t.id)).toContain(recent.token.id);
  });

  it("returns no tokenHash field on any row", async () => {
    await mintToken({
      userId: "user-A",
      name: "leak-check",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });
    const list = await listTokens("user-A");
    expect(JSON.stringify(list)).not.toContain("tokenHash");
  });
});

describe("revokeToken — round-trip and idempotence", () => {
  it("revoking own token sets revokedAt on subsequent list", async () => {
    const minted = await mintToken({
      userId: "user-A",
      name: "to-revoke",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    await revokeToken({ userId: "user-A", tokenId: minted.token.id });
    const list = await listTokens("user-A");
    const row = list.find((t) => t.id === minted.token.id);
    expect(row?.revokedAt).toBeInstanceOf(Date);
  });

  it("user A cannot revoke user B's token (no error, no state change)", async () => {
    const bToken = await mintToken({
      userId: "user-B",
      name: "victim",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    await expect(
      revokeToken({ userId: "user-A", tokenId: bToken.token.id }),
    ).resolves.toBeUndefined();

    expect(tokenStore.get(bToken.token.id)?.revokedAt).toBeNull();
  });

  it("revoking an already-revoked token is a silent no-op", async () => {
    const minted = await mintToken({
      userId: "user-A",
      name: "double-revoke",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    await revokeToken({ userId: "user-A", tokenId: minted.token.id });
    const firstRevokedAt = tokenStore.get(minted.token.id)!.revokedAt!;

    await new Promise((r) => setTimeout(r, 5));
    await expect(
      revokeToken({ userId: "user-A", tokenId: minted.token.id }),
    ).resolves.toBeUndefined();

    expect(tokenStore.get(minted.token.id)!.revokedAt).toEqual(firstRevokedAt);
  });

  it("revoking a non-existent tokenId is a silent no-op", async () => {
    await expect(
      revokeToken({ userId: "user-A", tokenId: "nope" }),
    ).resolves.toBeUndefined();
  });
});

describe("getTokenAuditPeek — cross-user defense", () => {
  it("returns rows for the user's own token", async () => {
    const minted = await mintToken({
      userId: "user-A",
      name: "audited",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    auditStore.push({
      id: "log-1",
      tokenId: minted.token.id,
      userId: "user-A",
      toolName: "feedback_center_search_feedback",
      scope: "feedback:read",
      outcome: "ALLOWED",
      errorCode: null,
      latencyMs: 23,
      ipPrefix: "10.0.0.0/24",
      userAgentPrefix: "claude-desktop",
      createdAt: new Date(),
    });

    const rows = await getTokenAuditPeek({
      userId: "user-A",
      tokenId: minted.token.id,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.toolName).toBe("feedback_center_search_feedback");
  });

  it("returns empty when querying another user's tokenId", async () => {
    const bToken = await mintToken({
      userId: "user-B",
      name: "b-audit",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    auditStore.push({
      id: "log-b",
      tokenId: bToken.token.id,
      userId: "user-B",
      toolName: "feedback_center_search_feedback",
      scope: "feedback:read",
      outcome: "ALLOWED",
      errorCode: null,
      latencyMs: 11,
      ipPrefix: "10.0.0.0/24",
      userAgentPrefix: "claude-desktop",
      createdAt: new Date(),
    });

    const rows = await getTokenAuditPeek({
      userId: "user-A",
      tokenId: bToken.token.id,
    });
    expect(rows).toHaveLength(0);
  });

  it("respects custom limit and clamps over 100", async () => {
    const minted = await mintToken({
      userId: "user-A",
      name: "many",
      scopes: ["feedback:read"],
      expiresAtIso: isoIn(30),
    });

    for (let i = 0; i < 150; i++) {
      auditStore.push({
        id: `log-${i}`,
        tokenId: minted.token.id,
        userId: "user-A",
        toolName: "feedback_center_search_feedback",
        scope: "feedback:read",
        outcome: "ALLOWED",
        errorCode: null,
        latencyMs: 1,
        ipPrefix: "10.0.0.0/24",
        userAgentPrefix: "ua",
        createdAt: new Date(Date.now() - i * 1000),
      });
    }

    const def = await getTokenAuditPeek({
      userId: "user-A",
      tokenId: minted.token.id,
    });
    expect(def).toHaveLength(25);

    const big = await getTokenAuditPeek({
      userId: "user-A",
      tokenId: minted.token.id,
      limit: 9999,
    });
    expect(big).toHaveLength(100);

    const small = await getTokenAuditPeek({
      userId: "user-A",
      tokenId: minted.token.id,
      limit: 5,
    });
    expect(small).toHaveLength(5);
  });
});
