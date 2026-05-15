import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import packageJson from "@/package.json";

/**
 * Creates a configured MCP server instance with name `pulse` and version
 * sourced from package.json.
 *
 * Tools and resources are intentionally NOT registered here — they are added
 * in T11–T23 (per-tool implementations) and tied together in T24 (route
 * handler). This file is the constructor only.
 *
 * Pinned to @modelcontextprotocol/sdk v1.26.0 (the version required by the
 * mcp-handler@1.1.0 peer dependency). See
 * .sisyphus/notepads/pulse-mcp-server/issues.md for context.
 */
export function createMcpServer(): McpServer {
  return new McpServer(
    {
      name: "pulse",
      version: packageJson.version,
    },
    {
      capabilities: {
        tools: {},
        resources: {},
      },
    },
  );
}
