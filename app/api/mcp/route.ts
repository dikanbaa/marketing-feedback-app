import { createMcpHandler, withMcpAuth, getPublicOrigin } from "mcp-handler";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";

import packageJson from "@/package.json";
import {
  resolvePersonalAccessToken,
  touchToken,
} from "@/lib/mcp/auth";
import { registerAllToolsAndResources } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIpFromRequest(req: Request): string | undefined {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || undefined;
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim() || undefined;
  return undefined;
}

async function verifyToken(
  req: Request,
  _bearerToken?: string,
): Promise<AuthInfo | undefined> {
  const result = await resolvePersonalAccessToken(req);
  if ("error" in result) {
    return undefined;
  }

  const ip = clientIpFromRequest(req);
  const userAgent = req.headers.get("user-agent") ?? undefined;

  void touchToken(result.token.id, ip, userAgent);

  const baseUrl = process.env.NEXTAUTH_URL ?? getPublicOrigin(req);

  const expiresAtMs = result.token.expiresAt
    ? new Date(result.token.expiresAt).getTime()
    : undefined;

  return {
    token: "",
    clientId: result.user.id,
    scopes: result.scopes,
    expiresAt: expiresAtMs ? Math.floor(expiresAtMs / 1000) : undefined,
    extra: {
      userId: result.user.id,
      tokenId: result.token.id,
      scopes: result.scopes,
      baseUrl,
      ip,
      userAgent,
    },
  };
}

const mcpHandler = createMcpHandler(
  (server) => {
    registerAllToolsAndResources(server);
  },
  {
    serverInfo: {
      name: "feedback-center",
      version: packageJson.version,
    },
    capabilities: {
      tools: {},
      resources: {},
    },
  },
  {
    basePath: "/api",
    maxDuration: 60,
    verboseLogs: false,
  },
);

const authedHandler = withMcpAuth(mcpHandler, verifyToken, { required: true });

export {
  authedHandler as GET,
  authedHandler as POST,
  authedHandler as DELETE,
};
