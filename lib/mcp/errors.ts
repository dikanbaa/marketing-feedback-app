/**
 * MCP Error Catalog & Helpers — single source of truth.
 *
 * Pure data + formatting. No Prisma. No I/O. No side effects.
 *
 * Two error surfaces must stay consistent:
 *   1. JSON-RPC 2.0 envelope (`errorToJsonRpc`) — for protocol-level errors
 *   2. Tool-call `content[]` block with `isError: true` (`formatErrorAsContent`)
 *      — for in-band errors raised inside a tool handler
 *
 * The `next_action` field is a **mandatory, actionable instruction** modeled
 * after Stripe's API error UX. LLM clients use it to recover without bothering
 * the user. Every code MUST have a next_action — keep it imperative and
 * specific.
 *
 * Security:
 *   - Stack traces NEVER appear in any user-facing field. The `wrapDownstream`
 *     helper strips them.
 *   - Inputs are NOT echoed back as `details` — fields are explicit.
 *   - Callers redact tokens BEFORE passing strings to any helper here.
 */
 
export type McpErrorCode =
  | "unauthorized"
  | "scope_denied"
  | "rate_limited"
  | "validation_failed"
  | "not_found"
  | "self_vote_not_allowed"
  | "already_voted"
  | "already_watching"
  | "not_watching"
  | "comment_too_long"
  | "mention_limit_exceeded"
  | "admin_required"
  | "downstream_error";

export type McpErrorPayload = {
  code: McpErrorCode;
  message: string;
  next_action?: string;
  retry_after_ms?: number;
  details?: Record<string, unknown>;
};

/**
 * The single source of truth for every error code.
 * Each entry MUST have a populated `next_action`.
 */
const CATALOG: Record<McpErrorCode, { message: string; next_action: string }> = {
  unauthorized: {
    message: "Token is missing, malformed, expired, or revoked.",
    next_action:
      "Mint a new token at /settings/integrations and update your client config.",
  },
  scope_denied: {
    message: "This tool requires a scope your token does not have.",
    next_action:
      "Mint a new token with the required scope, or use a different tool.",
  },
  rate_limited: {
    message: "Too many requests in a short window.",
    next_action: "Wait the duration in retry_after_ms and try again.",
  },
  validation_failed: {
    message: "Input failed validation.",
    next_action: "Fix the listed fields and retry. See details for specifics.",
  },
  not_found: {
    message: "The requested feedback, platform, or user was not found.",
    next_action: "Verify the id with `feedback_center_search_feedback` first.",
  },
  self_vote_not_allowed: {
    message: "You authored this feedback, so you cannot vote on it.",
    next_action: "Vote on a different feedback item instead.",
  },
  already_voted: {
    message: "Vote is already cast on this feedback.",
    next_action: "Call `feedback_center_unvote` to remove your vote.",
  },
  already_watching: {
    message: "You are already watching this feedback.",
    next_action: "Call `feedback_center_unwatch` to stop watching.",
  },
  not_watching: {
    message: "You are not currently watching this feedback.",
    next_action: "Call `feedback_center_watch` to start watching.",
  },
  comment_too_long: {
    message: "Comment exceeds the maximum length.",
    next_action: "Trim to the limit shown in details and retry.",
  },
  mention_limit_exceeded: {
    message: "Too many @mentions in one comment.",
    next_action: "Remove mentions to fit under the cap and retry.",
  },
  admin_required: {
    message: "This tool requires the ADMIN role on your Feedback Center account.",
    next_action: "Ask a Feedback Center admin to perform this action.",
  },
  downstream_error: {
    message: "An unexpected error occurred.",
    next_action:
      "Try again in a minute. If it persists, contact Feedback Center support with the requestId in details.",
  },
};

/** Every defined error code, exported as a readonly tuple for iteration. */
export const ALL_CODES: readonly McpErrorCode[] = Object.freeze(
  Object.keys(CATALOG) as McpErrorCode[],
);

/**
 * Build a fully-formed `McpErrorPayload` from a catalog entry, with optional
 * overrides. Defaults from the catalog are merged with `opts`. The `code` in
 * `opts` is ignored — the catalog code wins.
 */
export function mcpError(
  code: McpErrorCode,
  opts: Partial<Omit<McpErrorPayload, "code">> = {},
): McpErrorPayload {
  const entry = CATALOG[code];
  const payload: McpErrorPayload = {
    code,
    message: opts.message ?? entry.message,
    next_action: opts.next_action ?? entry.next_action,
  };
  if (opts.retry_after_ms !== undefined) {
    payload.retry_after_ms = opts.retry_after_ms;
  }
  if (opts.details !== undefined) {
    // Defensive copy; never reuse caller's object reference.
    payload.details = { ...opts.details };
  }
  return payload;
}

/**
 * Throwable wrapper around an `McpErrorPayload`.
 *
 * Tool handlers throw this to signal an in-band tool error (e.g. not_found,
 * already_voted). The route layer's `withAudit` + try/catch unwraps the
 * payload via `err.payload` and serializes it consistently. Wrapping in a
 * real `Error` keeps stack traces correct for unexpected throws while
 * preserving the structured payload for catchers that opt in.
 */
export class McpToolError extends Error {
  constructor(public readonly payload: McpErrorPayload) {
    super(payload.message);
    this.name = "McpToolError";
  }
}

/**
 * Wrap an arbitrary thrown value as a `downstream_error` payload, scrubbing
 * any stack trace, raw Error object, or cause chain. Use this at the outer
 * boundary of any tool handler that catches an unexpected exception.
 *
 * @param requestId - opaque correlation id; surfaced in `details.requestId`
 *   so the user can quote it to support without leaking internals.
 */
export function wrapDownstream(
  _err: unknown,
  opts: { requestId?: string } = {},
): McpErrorPayload {
  // Intentionally do NOT read `_err.message`, `_err.stack`, or `_err.cause`.
  // Any of those may contain tokens, internal IDs, or paths.
  const details: Record<string, unknown> = {};
  if (opts.requestId) details.requestId = opts.requestId;
  return mcpError("downstream_error", {
    details: Object.keys(details).length > 0 ? details : undefined,
  });
}

/** Title-case a snake_case error code for display: `rate_limited` → `Rate Limited`. */
function titleCaseCode(code: McpErrorCode): string {
  return code
    .split("_")
    .map((w) => (w.length === 0 ? w : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

/**
 * Render a friendly Markdown block for the LLM tool-call `content[]`.
 * Pairs with `isError: true` on the tool result.
 *
 * Format:
 *   ❗ **Title Case Code**
 *   {message}
 *
 *   *Next:* {next_action}
 *
 *   *Retry after Ns*           ← only when retry_after_ms is set
 */
export function formatErrorAsContent(err: McpErrorPayload): string {
  const title = titleCaseCode(err.code);
  const lines: string[] = [];
  lines.push(`❗ **${title}**`);
  lines.push(err.message);
  if (err.next_action) {
    lines.push("");
    lines.push(`*Next:* ${err.next_action}`);
  }
  if (typeof err.retry_after_ms === "number" && err.retry_after_ms > 0) {
    const seconds = Math.ceil(err.retry_after_ms / 1000);
    lines.push("");
    lines.push(`*Retry after ${seconds}s*`);
  }
  return lines.join("\n");
}

/**
 * Map an MCP error code to its JSON-RPC 2.0 numeric code.
 *
 * Standard codes (from the spec):
 *   -32700 Parse error
 *   -32600 Invalid Request
 *   -32601 Method not found
 *   -32602 Invalid params
 *   -32603 Internal error
 *   -32000..-32099 reserved for application-defined server errors
 *
 * We use -32602 for input-shape failures and -326xx codes in the
 * application-server range for everything else, keeping them distinct so
 * clients can switch on them if they choose.
 */
function jsonRpcCodeFor(code: McpErrorCode): number {
  switch (code) {
    case "validation_failed":
    case "comment_too_long":
    case "mention_limit_exceeded":
      return -32602; // Invalid params
    case "unauthorized":
      return -32001;
    case "scope_denied":
      return -32002;
    case "rate_limited":
      return -32003;
    case "not_found":
      return -32004;
    case "admin_required":
      return -32005;
    case "self_vote_not_allowed":
      return -32010;
    case "already_voted":
      return -32011;
    case "already_watching":
      return -32012;
    case "not_watching":
      return -32013;
    case "downstream_error":
      return -32603; // Internal error
  }
}

export type JsonRpcId = string | number | null;

export type JsonRpcErrorEnvelope = {
  jsonrpc: "2.0";
  id: JsonRpcId;
  error: {
    code: number;
    message: string;
    data: McpErrorPayload;
  };
};

/**
 * Wrap an `McpErrorPayload` in a JSON-RPC 2.0 error envelope.
 * The full payload (including `next_action`) is preserved in `error.data`
 * so callers using a JSON-RPC parser still see the actionable hint.
 */
export function errorToJsonRpc(
  err: McpErrorPayload,
  requestId: JsonRpcId,
): JsonRpcErrorEnvelope {
  return {
    jsonrpc: "2.0",
    id: requestId,
    error: {
      code: jsonRpcCodeFor(err.code),
      message: err.message,
      data: err,
    },
  };
}
