import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PersonalAccessToken, User } from "@prisma/client";

type StoredUser = {
  id: string;
  name: string | null;
  email: string | null;
  emailVerified: Date | null;
  image: string | null;
  role: "USER" | "ADMIN";
  createdAt: Date;
  updatedAt: Date;
};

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

const userStore = new Map<string, StoredUser>();
const tokenStore = new Map<string, StoredToken>();

vi.mock("@/lib/db", () => ({
  prisma: {
    personalAccessToken: {
      findFirst: vi.fn(
        async ({
          where,
          include,
        }: {
          where: {
            prefix?: string;
            revokedAt?: null;
            expiresAt?: { gt?: Date };
            OR?: Array<
              | { expiresAt: null }
              | { expiresAt: { gt: Date } }
            >;
          };
          include?: { user?: boolean };
        }) => {
          for (const tok of tokenStore.values()) {
            if (where.prefix !== undefined && tok.prefix !== where.prefix) continue;
            if (where.revokedAt === null && tok.revokedAt !== null) continue;
            if (where.expiresAt?.gt) {
              if (tok.expiresAt === null) continue;
              if (tok.expiresAt <= where.expiresAt.gt) continue;
            }
            if (where.OR) {
              const matches = where.OR.some((clause) => {
                if ("expiresAt" in clause) {
                  if (clause.expiresAt === null) return tok.expiresAt === null;
                  if (clause.expiresAt && "gt" in clause.expiresAt) {
                    return (
                      tok.expiresAt !== null &&
                      tok.expiresAt > clause.expiresAt.gt
                    );
                  }
                }
                return false;
              });
              if (!matches) continue;
            }

            if (include?.user) {
              const user = userStore.get(tok.userId) ?? null;
              return { ...tok, user };
            }
            return { ...tok };
          }
          return null;
        },
      ),
      update: vi.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Partial<StoredToken>;
        }) => {
          const tok = tokenStore.get(where.id);
          if (!tok) {
            throw Object.assign(new Error("Record to update not found."), {
              code: "P2025",
            });
          }
          Object.assign(tok, data, { updatedAt: new Date() });
          return tok;
        },
      ),
    },
    user: {
      findUnique: vi.fn(
        async ({
          where,
          select,
        }: {
          where: { id: string };
          select?: { role?: boolean };
        }) => {
          const u = userStore.get(where.id);
          if (!u) return null;
          if (select?.role) {
            return { role: u.role };
          }
          return u;
        },
      ),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  generateToken,
  getPrefix,
  hashToken,
} from "@/lib/mcp/tokens";
import {
  resolvePersonalAccessToken,
  requireScopes,
  touchToken,
  type ResolvedAuth,
} from "@/lib/mcp/auth";
import type { Scope } from "@/lib/mcp/scopes";

const DAY_MS = 86_400_000;

let userIdCounter = 0;
let tokenIdCounter = 0;

function nextUserId() {
  return `user_${(++userIdCounter).toString(36)}`;
}
function nextTokenId() {
  return `tok_${(++tokenIdCounter).toString(36)}`;
}

function seedUser(role: "USER" | "ADMIN" = "USER"): StoredUser {
  const now = new Date();
  const u: StoredUser = {
    id: nextUserId(),
    name: "Test User",
    email: `${nextUserId()}@example.com`,
    emailVerified: null,
    image: null,
    role,
    createdAt: now,
    updatedAt: now,
  };
  userStore.set(u.id, u);
  return u;
}

function seedToken(
  user: StoredUser,
  scopes: Scope[],
  opts: {
    expiresInDays?: number;
    revokedAt?: Date | null;
    overrideHash?: string;
  } = {},
): { stored: StoredToken; fullToken: string } {
  const gen = generateToken("test");
  const now = new Date();
  const stored: StoredToken = {
    id: nextTokenId(),
    userId: user.id,
    tokenHash: opts.overrideHash ?? gen.hash,
    prefix: gen.prefix,
    last4: gen.fullToken.slice(-4),
    name: "test token",
    scopes,
    lastUsedAt: null,
    lastUsedIp: null,
    lastUsedUserAgent: null,
    expiresAt: new Date(Date.now() + (opts.expiresInDays ?? 30) * DAY_MS),
    revokedAt: opts.revokedAt ?? null,
    createdAt: now,
    updatedAt: now,
  };
  tokenStore.set(stored.id, stored);
  return { stored, fullToken: gen.fullToken };
}

function buildRequest(authHeader?: string): Request {
  const headers = new Headers();
  if (authHeader !== undefined) headers.set("Authorization", authHeader);
  return new Request("https://example.test/api/mcp", { headers });
}

beforeEach(() => {
  userStore.clear();
  tokenStore.clear();
  userIdCounter = 0;
  tokenIdCounter = 0;
  vi.mocked(prisma.personalAccessToken.findFirst).mockClear();
  vi.mocked(prisma.personalAccessToken.update).mockClear();
  vi.mocked(prisma.user.findUnique).mockClear();
});

describe("resolvePersonalAccessToken — header gates", () => {
  it("rejects when Authorization header is missing", async () => {
    const result = await resolvePersonalAccessToken(buildRequest());
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).not.toHaveBeenCalled();
  });

  it("rejects when Authorization header lacks Bearer prefix", async () => {
    const result = await resolvePersonalAccessToken(
      buildRequest("pulse_pat_test_abc"),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).not.toHaveBeenCalled();
  });

  it("rejects when Bearer prefix has no token", async () => {
    const result = await resolvePersonalAccessToken(buildRequest("Bearer "));
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).not.toHaveBeenCalled();
  });
});

describe("resolvePersonalAccessToken — token shape gates", () => {
  it("rejects malformed token (parseToken returns null)", async () => {
    const result = await resolvePersonalAccessToken(
      buildRequest("Bearer not-a-pulse-pat"),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).not.toHaveBeenCalled();
  });

  it("rejects tampered token with wrong checksum", async () => {
    seedUser();
    const { fullToken } = seedToken(seedUser(), ["feedback:read"]);
    const last4Re = /(.{4})$/;
    const tampered = fullToken.replace(
      last4Re,
      (m) => (m === "AAAA" ? "BBBB" : "AAAA"),
    );
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${tampered}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).not.toHaveBeenCalled();
  });
});

describe("resolvePersonalAccessToken — DB gates", () => {
  it("rejects when prefix is not found in DB", async () => {
    const gen = generateToken("test");
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${gen.fullToken}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(prisma.personalAccessToken.findFirst).toHaveBeenCalledTimes(1);
  });

  it("rejects when hash mismatches (right prefix, wrong full token)", async () => {
    const u = seedUser();
    const a = generateToken("test");
    const b = generateToken("test");
    tokenStore.set("tok_collide", {
      id: "tok_collide",
      userId: u.id,
      tokenHash: a.hash,
      prefix: a.prefix,
      last4: a.fullToken.slice(-4),
      name: "real",
      scopes: ["feedback:read"],
      lastUsedAt: null,
      lastUsedIp: null,
      lastUsedUserAgent: null,
      expiresAt: new Date(Date.now() + 30 * DAY_MS),
      revokedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const forged = `${a.prefix}${b.fullToken.slice(getPrefix(b.fullToken).length)}`;
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${forged}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
  });

  it("rejects an expired token", async () => {
    const u = seedUser();
    const { fullToken } = seedToken(u, ["feedback:read"], {
      expiresInDays: -1,
    });
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${fullToken}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
  });

  it("rejects a revoked token", async () => {
    const u = seedUser();
    const { fullToken } = seedToken(u, ["feedback:read"], {
      revokedAt: new Date(),
    });
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${fullToken}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
  });

  it("rejects when user relation resolves to null (cascade race)", async () => {
    const u = seedUser();
    const { fullToken, stored } = seedToken(u, ["feedback:read"]);
    userStore.delete(u.id);
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${fullToken}`),
    );
    expect("error" in result).toBe(true);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
    expect(stored.id).toBeDefined();
  });
});

describe("resolvePersonalAccessToken — valid token", () => {
  it("resolves a valid token to { token, user, scopes }", async () => {
    const u = seedUser();
    const { fullToken, stored } = seedToken(u, [
      "feedback:read",
      "feedback:write",
    ]);
    const result = await resolvePersonalAccessToken(
      buildRequest(`Bearer ${fullToken}`),
    );

    expect("error" in result).toBe(false);
    const auth = result as ResolvedAuth;
    expect(auth.token.id).toBe(stored.id);
    expect(auth.token.tokenHash).toBe(hashToken(fullToken));
    expect(auth.user.id).toBe(u.id);
    expect(auth.scopes).toEqual(["feedback:read", "feedback:write"]);
  });

  it("uses prefix-indexed lookup (not a table scan)", async () => {
    const u = seedUser();
    const { fullToken } = seedToken(u, ["feedback:read"]);
    await resolvePersonalAccessToken(buildRequest(`Bearer ${fullToken}`));
    const findFirstMock = vi.mocked(prisma.personalAccessToken.findFirst);
    expect(findFirstMock).toHaveBeenCalledTimes(1);
    const callArg = findFirstMock.mock.calls[0]?.[0] as
      | { where: { prefix?: string } }
      | undefined;
    expect(callArg?.where.prefix).toBe(getPrefix(fullToken));
  });
});

describe("requireScopes — basic gating", () => {
  it("propagates an existing error result", async () => {
    const result = await requireScopes(
      { error: { code: "unauthorized", message: "x", next_action: "y" } },
      ["feedback:read"],
    );
    expect(result.ok).toBe(false);
    expect((result as { error: { code: string } }).error.code).toBe("unauthorized");
  });

  it("returns ok when granted ⊇ required", async () => {
    const u = seedUser();
    const auth: ResolvedAuth = {
      token: { id: "t" } as PersonalAccessToken,
      user: u as unknown as User,
      scopes: ["feedback:read", "feedback:write"],
    };
    const result = await requireScopes(auth, ["feedback:read"]);
    expect(result.ok).toBe(true);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("returns scope_denied when a required scope is missing", async () => {
    const u = seedUser();
    const auth: ResolvedAuth = {
      token: { id: "t" } as PersonalAccessToken,
      user: u as unknown as User,
      scopes: ["feedback:read"],
    };
    const result = await requireScopes(auth, ["feedback:write"]);
    expect(result.ok).toBe(false);
    expect((result as { error: { code: string } }).error.code).toBe("scope_denied");
  });
});

describe("requireScopes — admin role re-check from DB", () => {
  it("admin role re-check: returns admin_required when DB role is USER even if scope is granted", async () => {
    const u = seedUser("ADMIN");
    const auth: ResolvedAuth = {
      token: { id: "t" } as PersonalAccessToken,
      user: u as unknown as User,
      scopes: ["feedback:admin"],
    };
    u.role = "USER";
    const result = await requireScopes(auth, ["feedback:admin"]);
    expect(result.ok).toBe(false);
    expect((result as { error: { code: string } }).error.code).toBe("admin_required");
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it("admin role re-check: returns ok when DB role is ADMIN and scope is granted", async () => {
    const u = seedUser("ADMIN");
    const auth: ResolvedAuth = {
      token: { id: "t" } as PersonalAccessToken,
      user: u as unknown as User,
      scopes: ["feedback:admin"],
    };
    const result = await requireScopes(auth, ["feedback:admin"]);
    expect(result.ok).toBe(true);
    expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it("admin role re-check: returns admin_required when user no longer exists", async () => {
    const u = seedUser("ADMIN");
    const auth: ResolvedAuth = {
      token: { id: "t" } as PersonalAccessToken,
      user: u as unknown as User,
      scopes: ["feedback:admin"],
    };
    userStore.delete(u.id);
    const result = await requireScopes(auth, ["feedback:admin"]);
    expect(result.ok).toBe(false);
    expect((result as { error: { code: string } }).error.code).toBe("admin_required");
  });
});

describe("touchToken", () => {
  it("updates lastUsedAt with truncated IP and capped UA", async () => {
    const u = seedUser();
    const { stored } = seedToken(u, ["feedback:read"]);
    await touchToken(stored.id, "192.168.1.55", "Mozilla/5.0 long-ua");
    const updated = tokenStore.get(stored.id)!;
    expect(updated.lastUsedAt).toBeInstanceOf(Date);
    expect(updated.lastUsedIp).toBe("192.168.1.0");
    expect(updated.lastUsedUserAgent).toBe("Mozilla/5.0 long-ua");
  });

  it("never throws and logs structured error when DB write fails", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(prisma.personalAccessToken.update).mockRejectedValueOnce(
      new Error("DB down"),
    );
    await expect(touchToken("nonexistent", "1.2.3.4", "ua")).resolves.toBeUndefined();
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    const [msg, payload] = consoleSpy.mock.calls[0] as [string, unknown];
    expect(msg).toBe("[mcp-auth] touchToken failed");
    expect(payload).toEqual({ tokenId: "nonexistent", error: "DB down" });
    consoleSpy.mockRestore();
  });

  it("does not log raw token, full IP, or full UA on failure", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(prisma.personalAccessToken.update).mockRejectedValueOnce(
      new Error("boom"),
    );
    const longUa = "X".repeat(1000);
    await touchToken("tok_x", "10.20.30.40", longUa);
    const all = consoleSpy.mock.calls.flat().map((v) => JSON.stringify(v)).join("|");
    expect(all).not.toMatch(/pulse_pat_/);
    expect(all).not.toMatch(/10\.20\.30\.40/);
    expect(all).not.toMatch(/X{200}/);
    consoleSpy.mockRestore();
  });
});
