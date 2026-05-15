import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    mcpAuditLog: {
      create: vi.fn(),
    },
  },
}));

import { prisma } from "@/lib/db";
import {
  truncateIp,
  truncateUserAgent,
  errorCodeToOutcome,
  recordCall,
  withAudit,
  type AuditCallArgs,
} from "@/lib/mcp/audit";
import { ALL_CODES, type McpErrorCode } from "@/lib/mcp/errors";

const createMock = vi.mocked(prisma.mcpAuditLog.create) as unknown as ReturnType<
  typeof vi.fn
>;

const VALID_OUTCOMES = new Set([
  "SUCCESS",
  "DENIED_AUTH",
  "DENIED_SCOPE",
  "DENIED_RATE",
  "INVALID_INPUT",
  "DOWNSTREAM_ERROR",
]);

const TOKEN_LIKE_RE = /pulse_pat_(live|test)_[0-9a-zA-Z]{32}_[0-9a-zA-Z]{4}/;

beforeEach(() => {
  createMock.mockReset();
  createMock.mockResolvedValue({});
});

describe("truncateIp", () => {
  it("zeros the last IPv4 octet", () => {
    expect(truncateIp("192.168.1.55")).toBe("192.168.1.0");
    expect(truncateIp("10.20.30.40")).toBe("10.20.30.0");
    expect(truncateIp("8.8.8.8")).toBe("8.8.8.0");
  });

  it("returns 'unknown' for invalid IPv4 octets", () => {
    expect(truncateIp("256.0.0.1")).toBe("unknown");
    expect(truncateIp("999.999.999.999")).toBe("unknown");
  });

  it("truncates IPv6 to first 3 hextets followed by '::'", () => {
    const out = truncateIp("2001:0db8:85a3:8d3:0:0:0:1");
    expect(out.startsWith("2001:0db8:85a3")).toBe(true);
    expect(out.endsWith("::")).toBe(true);
    expect(out).toBe("2001:0db8:85a3::");
  });

  it("handles compressed IPv6", () => {
    expect(truncateIp("2001:db8:1234::")).toBe("2001:db8:1234::");
    expect(truncateIp("fe80::1")).toBe("fe80:1::");
  });

  it("returns 'unknown' for undefined / empty / nonsense", () => {
    expect(truncateIp(undefined)).toBe("unknown");
    expect(truncateIp("")).toBe("unknown");
    expect(truncateIp("   ")).toBe("unknown");
    expect(truncateIp("not-an-ip")).toBe("unknown");
    expect(truncateIp("zzzz:zzzz::")).toBe("unknown");
  });
});

describe("truncateUserAgent", () => {
  it("returns the first 64 chars of a long UA", () => {
    const longUa = "Mozilla/5.0 ".repeat(50);
    const out = truncateUserAgent(longUa);
    expect(out.length).toBe(64);
    expect(out.startsWith("Mozilla/5.0")).toBe(true);
  });

  it("returns short UAs unchanged", () => {
    expect(truncateUserAgent("curl/8.5.0")).toBe("curl/8.5.0");
  });

  it("returns 'unknown' for undefined / empty", () => {
    expect(truncateUserAgent(undefined)).toBe("unknown");
    expect(truncateUserAgent("")).toBe("unknown");
  });
});

describe("errorCodeToOutcome", () => {
  it("maps every McpErrorCode to a valid McpAuditOutcome", () => {
    for (const code of ALL_CODES) {
      const outcome = errorCodeToOutcome(code);
      expect(VALID_OUTCOMES.has(outcome)).toBe(true);
    }
  });

  it("maps the documented categories", () => {
    expect(errorCodeToOutcome("unauthorized")).toBe("DENIED_AUTH");
    expect(errorCodeToOutcome("scope_denied")).toBe("DENIED_SCOPE");
    expect(errorCodeToOutcome("admin_required")).toBe("DENIED_SCOPE");
    expect(errorCodeToOutcome("rate_limited")).toBe("DENIED_RATE");
    expect(errorCodeToOutcome("validation_failed")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("comment_too_long")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("mention_limit_exceeded")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("self_vote_not_allowed")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("already_voted")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("already_watching")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("not_watching")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("not_found")).toBe("INVALID_INPUT");
    expect(errorCodeToOutcome("downstream_error")).toBe("DOWNSTREAM_ERROR");
  });

  it("falls back to DOWNSTREAM_ERROR for unknown codes", () => {
    expect(errorCodeToOutcome("totally_made_up" as McpErrorCode)).toBe(
      "DOWNSTREAM_ERROR",
    );
  });
});

describe("recordCall", () => {
  const baseArgs: AuditCallArgs = {
    tokenId: "tok_abc123",
    userId: "user_1",
    toolName: "feedback_center_search_feedback",
    scope: "feedback:read",
    outcome: "SUCCESS",
    latencyMs: 42,
    ip: "192.168.1.55",
    userAgent: "Mozilla/5.0 (X11; Linux x86_64)",
  };

  it("writes a single Prisma row with truncated ip + ua", async () => {
    await recordCall(baseArgs);

    expect(createMock).toHaveBeenCalledTimes(1);
    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data.tokenId).toBe("tok_abc123");
    expect(call.data.userId).toBe("user_1");
    expect(call.data.toolName).toBe("feedback_center_search_feedback");
    expect(call.data.scope).toBe("feedback:read");
    expect(call.data.outcome).toBe("SUCCESS");
    expect(call.data.latencyMs).toBe(42);
    expect(call.data.ipPrefix).toBe("192.168.1.0");
    expect(call.data.userAgentPrefix).toBe("Mozilla/5.0 (X11; Linux x86_64)");
    expect(call.data.errorCode).toBe(null);
  });

  it("does NOT store input/output payloads in the audit row", async () => {
    await recordCall(baseArgs);

    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data).not.toHaveProperty("details");
    expect(call.data).not.toHaveProperty("input");
    expect(call.data).not.toHaveProperty("inputs");
    expect(call.data).not.toHaveProperty("request_body");
    expect(call.data).not.toHaveProperty("requestBody");
    expect(call.data).not.toHaveProperty("payload");
    expect(call.data).not.toHaveProperty("output");
    expect(call.data).not.toHaveProperty("response");
  });

  it("stores 'unknown' for missing ip/userAgent", async () => {
    await recordCall({
      tokenId: null,
      userId: "user_1",
      toolName: "feedback_center_get_feedback",
      scope: "feedback:read",
      outcome: "SUCCESS",
      latencyMs: 10,
    });

    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data.ipPrefix).toBe("unknown");
    expect(call.data.userAgentPrefix).toBe("unknown");
    expect(call.data.tokenId).toBe(null);
  });

  it("logs structured error and returns void when DB write fails", async () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    createMock.mockRejectedValueOnce(new Error("DB down"));

    await expect(recordCall(baseArgs)).resolves.toBeUndefined();
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);

    const callArgs = consoleErrorSpy.mock.calls[0];
    const tag = callArgs?.[0];
    const payload = callArgs?.[1];
    expect(tag).toBe("[mcp-audit] failed to record call");
    expect(payload).toMatchObject({
      tokenId: "tok_abc123",
      userId: "user_1",
      toolName: "feedback_center_search_feedback",
      error: "DB down",
    });
    const serialized = JSON.stringify(callArgs);
    expect(serialized).not.toMatch(TOKEN_LIKE_RE);
    expect(serialized).not.toMatch(/at \w+ \(/);

    consoleErrorSpy.mockRestore();
  });
});

describe("withAudit", () => {
  const baseArgs = {
    tokenId: "tok_abc123",
    userId: "user_1",
    toolName: "feedback_center_vote",
    scope: "feedback:write" as const,
    ip: "10.20.30.40",
    userAgent: "Cursor/1.0",
  };

  let nowSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    let t = 1_000_000;
    nowSpy = vi.spyOn(Date, "now").mockImplementation(() => {
      t += 25;
      return t;
    });
  });

  afterEach(() => {
    nowSpy.mockRestore();
  });

  it("returns the handler value and writes a SUCCESS row on success", async () => {
    const result = await withAudit({
      ...baseArgs,
      handler: async () => "ok",
    });

    expect(result).toBe("ok");
    expect(createMock).toHaveBeenCalledTimes(1);
    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data.outcome).toBe("SUCCESS");
    expect(typeof call.data.latencyMs).toBe("number");
    expect(call.data.latencyMs).toBeGreaterThanOrEqual(0);
    expect(call.data.errorCode).toBe(null);
    expect(call.data.toolName).toBe("feedback_center_vote");
    expect(call.data.ipPrefix).toBe("10.20.30.0");
    expect(call.data.userAgentPrefix).toBe("Cursor/1.0");
  });

  it("re-throws original error AND writes audit row on failure", async () => {
    const boom = new Error("downstream boom");
    await expect(
      withAudit({
        ...baseArgs,
        handler: async () => {
          throw boom;
        },
      }),
    ).rejects.toBe(boom);

    expect(createMock).toHaveBeenCalledTimes(1);
    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data.outcome).toBe("DOWNSTREAM_ERROR");
    expect(call.data.errorCode).toBe(null);
  });

  it("uses resolveOutcome to categorize known errors", async () => {
    const err = new Error("rate limited");
    await expect(
      withAudit({
        ...baseArgs,
        handler: async () => {
          throw err;
        },
        resolveOutcome: () => ({
          outcome: "DENIED_RATE",
          errorCode: "rate_limited",
        }),
      }),
    ).rejects.toBe(err);

    const call = createMock.mock.calls[0]?.[0] as { data: Record<string, unknown> };
    expect(call.data.outcome).toBe("DENIED_RATE");
    expect(call.data.errorCode).toBe("rate_limited");
  });

  it("does not block the success response on a slow audit write", async () => {
    let resolveCreate: ((value: unknown) => void) | undefined;
    createMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );

    const result = await withAudit({
      ...baseArgs,
      handler: async () => "fast",
    });

    expect(result).toBe("fast");
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(resolveCreate).toBeDefined();
    resolveCreate?.({});
  });

  it("awaits audit write on error path before re-throwing", async () => {
    let auditSettled = false;
    createMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          setTimeout(() => {
            auditSettled = true;
            resolve({});
          }, 10);
        }),
    );

    const err = new Error("handler failed");
    await expect(
      withAudit({
        ...baseArgs,
        handler: async () => {
          throw err;
        },
      }),
    ).rejects.toBe(err);

    expect(auditSettled).toBe(true);
  });
});
