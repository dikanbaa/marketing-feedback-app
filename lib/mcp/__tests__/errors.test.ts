import { describe, expect, it } from "vitest";
import {
  ALL_CODES,
  errorToJsonRpc,
  formatErrorAsContent,
  mcpError,
  wrapDownstream,
  type McpErrorCode,
} from "../errors";

describe("MCP error catalog", () => {
  it("exposes every defined code in ALL_CODES", () => {
    const expected: McpErrorCode[] = [
      "unauthorized",
      "scope_denied",
      "rate_limited",
      "validation_failed",
      "not_found",
      "self_vote_not_allowed",
      "already_voted",
      "already_watching",
      "not_watching",
      "comment_too_long",
      "mention_limit_exceeded",
      "admin_required",
      "downstream_error",
    ];
    expect([...ALL_CODES].sort()).toEqual([...expected].sort());
  });

  it("populates next_action for every code", () => {
    const missing: string[] = [];
    for (const code of ALL_CODES) {
      const err = mcpError(code);
      if (!err.next_action || err.next_action.trim().length === 0) {
        missing.push(code);
      }
    }
    expect(missing).toEqual([]);
  });

  it("every next_action starts with an uppercase imperative verb and ends with a period", () => {
    const failures: { code: McpErrorCode; next_action: string; reason: string }[] = [];
    for (const code of ALL_CODES) {
      const err = mcpError(code);
      const next = err.next_action!;
      if (!/^[A-Z]/.test(next)) {
        failures.push({ code, next_action: next, reason: "does not start uppercase" });
      }
      if (!/\.\s*$/.test(next)) {
        failures.push({ code, next_action: next, reason: "does not end with a period" });
      }
    }
    expect(failures).toEqual([]);
  });

  it("every message ends with a period", () => {
    for (const code of ALL_CODES) {
      const err = mcpError(code);
      expect(err.message).toMatch(/\.\s*$/);
    }
  });
});

describe("mcpError()", () => {
  it("merges details and retry_after_ms from opts", () => {
    const err = mcpError("rate_limited", {
      retry_after_ms: 5000,
      details: { window: "60s" },
    });
    expect(err).toEqual({
      code: "rate_limited",
      message: "Too many requests in a short window.",
      next_action: "Wait the duration in retry_after_ms and try again.",
      retry_after_ms: 5000,
      details: { window: "60s" },
    });
  });

  it("omits retry_after_ms and details when not provided", () => {
    const err = mcpError("not_found");
    expect(err.retry_after_ms).toBeUndefined();
    expect(err.details).toBeUndefined();
  });

  it("defensively copies details so caller mutations do not leak in", () => {
    const original: Record<string, unknown> = { field: "title" };
    const err = mcpError("validation_failed", { details: original });
    original.field = "MUTATED";
    expect((err.details as Record<string, unknown>).field).toBe("title");
  });

  it("allows overriding the default message", () => {
    const err = mcpError("validation_failed", {
      message: "Title must be at least 5 characters.",
    });
    expect(err.message).toBe("Title must be at least 5 characters.");
    expect(err.next_action).toBeDefined();
  });
});

describe("wrapDownstream()", () => {
  it("never leaks stack, message, or cause from the source error", () => {
    const fake = new Error("boom: db at /var/secret/path with token pulse_pat_live_xxx");
    fake.stack = "Error: boom\n    at Object.<anonymous> (/internal/path.ts:42:7)";
    (fake as Error & { cause?: unknown }).cause = new Error("inner cause leaks");

    const result = wrapDownstream(fake, { requestId: "req_abc123" });

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain("boom");
    expect(serialized).not.toContain("stack");
    expect(serialized).not.toContain("/var/secret");
    expect(serialized).not.toContain("pulse_pat_live");
    expect(serialized).not.toContain("inner cause");

    expect(Object.keys(result)).not.toContain("stack");
    expect(result).toMatchObject({
      code: "downstream_error",
      message: "An unexpected error occurred.",
      details: { requestId: "req_abc123" },
    });
    expect(result.next_action).toBeDefined();
  });

  it("omits requestId when not provided", () => {
    const result = wrapDownstream(new Error("anything"));
    expect(result.code).toBe("downstream_error");
    expect(result.details).toBeUndefined();
  });

  it("handles non-Error throwables (string, undefined, plain object)", () => {
    expect(wrapDownstream("a string was thrown").code).toBe("downstream_error");
    expect(wrapDownstream(undefined).code).toBe("downstream_error");
    expect(wrapDownstream({ weird: true }).code).toBe("downstream_error");
  });
});

describe("formatErrorAsContent()", () => {
  it("renders rate_limited with retry-after as Markdown", () => {
    const err = mcpError("rate_limited", { retry_after_ms: 5000 });
    const md = formatErrorAsContent(err);
    expect(md).toMatchInlineSnapshot(`
      "❗ **Rate Limited**
      Too many requests in a short window.

      *Next:* Wait the duration in retry_after_ms and try again.

      *Retry after 5s*"
    `);
  });

  it("renders without retry-after line when retry_after_ms is absent", () => {
    const md = formatErrorAsContent(mcpError("not_found"));
    expect(md).not.toContain("Retry after");
    expect(md).toContain("❗ **Not Found**");
    expect(md).toContain("*Next:*");
  });

  it("title-cases multi-segment codes (self_vote_not_allowed → Self Vote Not Allowed)", () => {
    const md = formatErrorAsContent(mcpError("self_vote_not_allowed"));
    expect(md).toContain("❗ **Self Vote Not Allowed**");
  });

  it("rounds retry_after_ms up to whole seconds", () => {
    const md = formatErrorAsContent(mcpError("rate_limited", { retry_after_ms: 1500 }));
    expect(md).toContain("*Retry after 2s*");
  });

  it("never includes a stack-trace marker even if details look hostile", () => {
    const wrapped = wrapDownstream(new Error("leaky"), { requestId: "req_xyz" });
    const md = formatErrorAsContent(wrapped);
    expect(md).not.toContain("stack");
    expect(md).not.toContain("leaky");
    expect(md).toContain("❗ **Downstream Error**");
  });
});

describe("errorToJsonRpc()", () => {
  it("wraps the payload in a JSON-RPC 2.0 envelope and preserves data", () => {
    const err = mcpError("validation_failed", {
      details: { fields: [{ field: "title", problem: "too short" }] },
    });
    const env = errorToJsonRpc(err, 42);
    expect(env).toEqual({
      jsonrpc: "2.0",
      id: 42,
      error: {
        code: -32602,
        message: "Input failed validation.",
        data: err,
      },
    });
  });

  it("supports null id (notification-style requests)", () => {
    const env = errorToJsonRpc(mcpError("unauthorized"), null);
    expect(env.id).toBeNull();
    expect(env.error.code).toBe(-32001);
  });

  it("supports string ids", () => {
    const env = errorToJsonRpc(mcpError("rate_limited"), "req-abc-1");
    expect(env.id).toBe("req-abc-1");
    expect(env.error.code).toBe(-32003);
  });

  it("maps every catalog code to a numeric JSON-RPC code in {-32602} ∪ [-32099,-32000] ∪ {-32603}", () => {
    for (const code of ALL_CODES) {
      const env = errorToJsonRpc(mcpError(code), 1);
      const c = env.error.code;
      const ok =
        c === -32602 || c === -32603 || (c >= -32099 && c <= -32000);
      expect(ok, `code ${code} mapped to ${c}`).toBe(true);
    }
  });

  it("never includes a stack field anywhere in the envelope", () => {
    const env = errorToJsonRpc(
      wrapDownstream(new Error("boom-stacky")),
      "req_1",
    );
    const serialized = JSON.stringify(env);
    expect(serialized).not.toContain("stack");
    expect(serialized).not.toContain("boom-stacky");
  });
});
