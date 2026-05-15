/**
 * Per-request middleware for MCP tool and resource calls.
 *
 * Order is fixed and security-critical: auth (already done by withMcpAuth in
 * the route layer) → scope → rate-limit → audit → handler. Reordering or
 * skipping any stage would break the security model. Every stage records an
 * audit row, including denials.
 *
 * Stateful concerns (rate limiter) are module-scoped singletons so all
 * requests in a single Node process share the same window.
 */
import type { ServerNotification, ServerRequest } from "@modelcontextprotocol/sdk/types.js";
import type { RequestHandlerExtra } from "@modelcontextprotocol/sdk/shared/protocol.js";

import {
  TOOL_SCOPES,
  type Scope,
} from "@/lib/mcp/scopes";
import {
  requireScopes,
  type ResolvedAuth,
} from "@/lib/mcp/auth";
import {
  recordCall,
  errorCodeToOutcome,
} from "@/lib/mcp/audit";
import {
  composeLimiters,
  createInMemoryRateLimiter,
  type RateLimiter,
} from "@/lib/mcp/rate-limit";
import {
  formatErrorAsContent,
  mcpError,
  McpToolError,
  type McpErrorCode,
  type McpErrorPayload,
} from "@/lib/mcp/errors";
import type { ResourceContext, ResourceDefinition } from "@/lib/mcp/resources";

const PER_TOKEN_LIMIT = { limit: 120, windowMs: 60_000 };
const PER_USER_LIMIT = { limit: 200, windowMs: 60_000 };

let limiterSingleton: RateLimiter | null = null;
let limiterCreatedAt: number | null = null;
function getRateLimiter(): RateLimiter {
  if (!limiterSingleton) {
    limiterSingleton = createInMemoryRateLimiter();
    limiterCreatedAt = Date.now();
    console.info("[mcp-debug] rate limiter created at", limiterCreatedAt);
  }
  return limiterSingleton;
}

export interface McpAuthExtra {
  userId: string;
  tokenId: string;
  scopes: Scope[];
  baseUrl: string;
  ip?: string;
  userAgent?: string;
}

type Extra = RequestHandlerExtra<ServerRequest, ServerNotification>;

function readAuthExtra(extra: Extra): McpAuthExtra | null {
  const raw = extra.authInfo?.extra;
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<McpAuthExtra>;
  if (
    typeof r.userId !== "string" ||
    typeof r.tokenId !== "string" ||
    !Array.isArray(r.scopes) ||
    typeof r.baseUrl !== "string"
  ) {
    return null;
  }
  return {
    userId: r.userId,
    tokenId: r.tokenId,
    scopes: r.scopes as Scope[],
    baseUrl: r.baseUrl,
    ip: typeof r.ip === "string" ? r.ip : undefined,
    userAgent: typeof r.userAgent === "string" ? r.userAgent : undefined,
  };
}

function toolErrorContent(payload: McpErrorPayload): {
  content: Array<{ type: "text"; text: string }>;
  isError: true;
  structuredContent: { error: McpErrorPayload };
} {
  return {
    content: [{ type: "text", text: formatErrorAsContent(payload) }],
    isError: true,
    structuredContent: { error: payload },
  };
}

function asMcpErrorCode(code: string): McpErrorCode {
  const known: McpErrorCode[] = [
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
  return (known as readonly string[]).includes(code)
    ? (code as McpErrorCode)
    : "downstream_error";
}

function payloadFromError(err: unknown): McpErrorPayload {
  if (err instanceof McpToolError) return err.payload;
  if (err instanceof Error && /ZodError/.test(err.name)) {
    return mcpError("validation_failed", {
      details: { issues: parseZodIssues(err) },
    });
  }
  console.error("[mcp] downstream error", {
    error: err instanceof Error ? err.name : "unknown",
  });
  return mcpError("downstream_error");
}

function parseZodIssues(err: unknown): unknown {
  try {
    if (err && typeof err === "object" && "issues" in err) {
      return (err as { issues: unknown }).issues;
    }
  } catch {
    /* ignore */
  }
  return undefined;
}

/**
 * Build the synthetic auth result expected by `requireScopes`. We already
 * know auth succeeded (withMcpAuth let the request through) — this lets us
 * reuse the same gate for scope and admin-role re-check without duplicating
 * the logic.
 */
function buildAuthForScopeCheck(
  authExtra: McpAuthExtra,
): ResolvedAuth {
  return {
    token: { id: authExtra.tokenId } as ResolvedAuth["token"],
    user: { id: authExtra.userId } as ResolvedAuth["user"],
    scopes: authExtra.scopes,
  };
}

export interface InvokeToolArgs {
  toolName: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  args: any;
  extra: Extra;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (input: any, ctx: any) => Promise<any>;
}

export async function invokeToolWithMiddleware(
  invocation: InvokeToolArgs,
): Promise<{
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: true;
}> {
  const { toolName, args, extra, handler } = invocation;
  const authExtra = readAuthExtra(extra);
  if (!authExtra) {
    const payload = mcpError("unauthorized");
    return toolErrorContent(payload);
  }

  const scope = TOOL_SCOPES[toolName];
  if (!scope) {
    const payload = mcpError("not_found");
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName,
      scope: "feedback:read",
      outcome: "INVALID_INPUT",
      errorCode: "not_found",
      latencyMs: 0,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    return toolErrorContent(payload);
  }

  const scopeCheck = await requireScopes(buildAuthForScopeCheck(authExtra), [scope]);
  if (!scopeCheck.ok) {
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName,
      scope,
      outcome: errorCodeToOutcome(scopeCheck.error.code as McpErrorCode),
      errorCode: scopeCheck.error.code,
      latencyMs: 0,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    return toolErrorContent(scopeCheck.error);
  }

  const limiter = getRateLimiter();
  const rate = composeLimiters(
    { key: `token:${authExtra.tokenId}`, opts: PER_TOKEN_LIMIT },
    { key: `user:${authExtra.userId}`, opts: PER_USER_LIMIT },
  )(limiter);
  console.info("[mcp-debug] tool rate check", {
    tool: toolName,
    tokenId: authExtra.tokenId,
    allowed: rate.allowed,
    remaining: rate.remaining,
  });
  if (!rate.allowed) {
    const payload = mcpError("rate_limited", {
      retry_after_ms: Math.max(1, rate.resetMs),
    });
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName,
      scope,
      outcome: "DENIED_RATE",
      errorCode: "rate_limited",
      latencyMs: 0,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    return toolErrorContent(payload);
  }

  const start = Date.now();
  try {
    const result = await handler(args, {
      userId: authExtra.userId,
      baseUrl: authExtra.baseUrl,
    });
    void recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName,
      scope,
      outcome: "SUCCESS",
      latencyMs: Date.now() - start,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    return result as {
      content: Array<{ type: "text"; text: string }>;
      structuredContent?: Record<string, unknown>;
    };
  } catch (err) {
    const payload = payloadFromError(err);
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName,
      scope,
      outcome: errorCodeToOutcome(asMcpErrorCode(payload.code)),
      errorCode: payload.code,
      latencyMs: Date.now() - start,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    return toolErrorContent(payload);
  }
}

export interface InvokeResourceArgs {
  resource: ResourceDefinition;
  uri: URL;
  params: Record<string, string>;
  extra: Extra;
}

export async function invokeResourceWithMiddleware(
  invocation: InvokeResourceArgs,
): Promise<{
  contents: Array<{ uri: string; mimeType: string; text: string }>;
}> {
  const { resource, uri, params, extra } = invocation;
  const auditTag = `resource:${resource.name}`;
  const authExtra = readAuthExtra(extra);
  if (!authExtra) {
    throw new McpToolError(mcpError("unauthorized"));
  }

  const scopeCheck = await requireScopes(
    buildAuthForScopeCheck(authExtra),
    [resource.scope],
  );
  if (!scopeCheck.ok) {
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName: auditTag,
      scope: resource.scope,
      outcome: errorCodeToOutcome(scopeCheck.error.code as McpErrorCode),
      errorCode: scopeCheck.error.code,
      latencyMs: 0,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    throw new McpToolError(scopeCheck.error);
  }

  const limiter = getRateLimiter();
  const rate = composeLimiters(
    { key: `token:${authExtra.tokenId}`, opts: PER_TOKEN_LIMIT },
    { key: `user:${authExtra.userId}`, opts: PER_USER_LIMIT },
  )(limiter);
  if (!rate.allowed) {
    const payload = mcpError("rate_limited", {
      retry_after_ms: Math.max(1, rate.resetMs),
    });
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName: auditTag,
      scope: resource.scope,
      outcome: "DENIED_RATE",
      errorCode: "rate_limited",
      latencyMs: 0,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    throw new McpToolError(payload);
  }

  const ctx: ResourceContext = {
    baseUrl: authExtra.baseUrl,
    userId: authExtra.userId,
  };

  const start = Date.now();
  try {
    const contents = await resource.read(params, ctx);
    void recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName: auditTag,
      scope: resource.scope,
      outcome: "SUCCESS",
      latencyMs: Date.now() - start,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    void uri;
    return { contents };
  } catch (err) {
    const payload = payloadFromError(err);
    await recordCall({
      tokenId: authExtra.tokenId,
      userId: authExtra.userId,
      toolName: auditTag,
      scope: resource.scope,
      outcome: errorCodeToOutcome(asMcpErrorCode(payload.code)),
      errorCode: payload.code,
      latencyMs: Date.now() - start,
      ip: authExtra.ip,
      userAgent: authExtra.userAgent,
    });
    throw new McpToolError(payload);
  }
}
