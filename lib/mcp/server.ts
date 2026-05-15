import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import packageJson from "@/package.json";

import { TOOL_SCOPES, type Scope } from "@/lib/mcp/scopes";
import { getAllResources } from "@/lib/mcp/resources";

import { definition as searchFeedbackDef } from "@/lib/mcp/tools/search-feedback";
import { definition as getFeedbackDef } from "@/lib/mcp/tools/get-feedback";
import {
  definition as listPlatformsDef,
  handler as listPlatformsHandler,
} from "@/lib/mcp/tools/list-platforms";
import {
  TOOL_NAME as MY_ACTIVITY_NAME,
  TOOL_DESCRIPTION as MY_ACTIVITY_DESCRIPTION,
  inputSchema as myActivitySchema,
  handleMyActivity,
} from "@/lib/mcp/tools/my-activity";
import {
  definition as getRoadmapDef,
  handler as getRoadmapHandler,
} from "@/lib/mcp/tools/get-roadmap";
import { definition as createFeedbackDef } from "@/lib/mcp/tools/create-feedback";
import { voteDefinition, unvoteDefinition } from "@/lib/mcp/tools/vote";
import { comment as commentDef } from "@/lib/mcp/tools/comment";
import { watch as watchDef, unwatch as unwatchDef } from "@/lib/mcp/tools/watch";
import { definition as requestReopenDef } from "@/lib/mcp/tools/request-reopen";
import { definition as updateStatusDef } from "@/lib/mcp/tools/admin-update-status";
import { definition as mergeDuplicatesDef } from "@/lib/mcp/tools/admin-merge-duplicates";

import {
  invokeToolWithMiddleware,
  invokeResourceWithMiddleware,
} from "@/lib/mcp/route-middleware";

export interface McpRequestContext {
  userId: string;
  tokenId: string;
  scopes: Scope[];
  baseUrl: string;
  ip?: string;
  userAgent?: string;
}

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

type ToolDescriptor = {
  name: string;
  description: string;
  inputShape: Record<string, unknown>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: (input: any, ctx: any) => Promise<any>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function shapeOf(schema: any): Record<string, unknown> {
  if (schema && typeof schema === "object" && "shape" in schema) {
    return schema.shape as Record<string, unknown>;
  }
  return schema as Record<string, unknown>;
}

function buildToolRegistry(): ToolDescriptor[] {
  return [
    {
      name: searchFeedbackDef.name,
      description: searchFeedbackDef.description,
      inputShape: shapeOf(searchFeedbackDef.inputSchema),
      handler: searchFeedbackDef.handler,
    },
    {
      name: getFeedbackDef.name,
      description: getFeedbackDef.description,
      inputShape: shapeOf(getFeedbackDef.inputSchema),
      handler: getFeedbackDef.handler,
    },
    {
      name: listPlatformsDef.name,
      description: listPlatformsDef.description,
      inputShape: listPlatformsDef.inputSchema as Record<string, unknown>,
      handler: listPlatformsHandler,
    },
    {
      name: MY_ACTIVITY_NAME,
      description: MY_ACTIVITY_DESCRIPTION,
      inputShape: myActivitySchema.shape,
      handler: handleMyActivity,
    },
    {
      name: getRoadmapDef.name,
      description: getRoadmapDef.description,
      inputShape: getRoadmapDef.inputSchema as Record<string, unknown>,
      handler: getRoadmapHandler,
    },
    {
      name: createFeedbackDef.name,
      description: createFeedbackDef.description,
      inputShape: shapeOf(createFeedbackDef.inputSchema),
      handler: createFeedbackDef.handler,
    },
    {
      name: voteDefinition.name,
      description: voteDefinition.description,
      inputShape: shapeOf(voteDefinition.inputSchema),
      handler: voteDefinition.handler,
    },
    {
      name: unvoteDefinition.name,
      description: unvoteDefinition.description,
      inputShape: shapeOf(unvoteDefinition.inputSchema),
      handler: unvoteDefinition.handler,
    },
    {
      name: commentDef.name,
      description: commentDef.description,
      inputShape: shapeOf(commentDef.inputSchema),
      handler: commentDef.handler,
    },
    {
      name: watchDef.name,
      description: watchDef.description,
      inputShape: shapeOf(watchDef.inputSchema),
      handler: watchDef.handler,
    },
    {
      name: unwatchDef.name,
      description: unwatchDef.description,
      inputShape: shapeOf(unwatchDef.inputSchema),
      handler: unwatchDef.handler,
    },
    {
      name: requestReopenDef.name,
      description: requestReopenDef.description,
      inputShape: shapeOf(requestReopenDef.inputSchema),
      handler: requestReopenDef.handler,
    },
    {
      name: updateStatusDef.name,
      description: updateStatusDef.description,
      inputShape: shapeOf(updateStatusDef.inputSchema),
      handler: updateStatusDef.handler,
    },
    {
      name: mergeDuplicatesDef.name,
      description: mergeDuplicatesDef.description,
      inputShape: shapeOf(mergeDuplicatesDef.inputSchema),
      handler: mergeDuplicatesDef.handler,
    },
  ];
}

/**
 * Drift gate: tool registry MUST match the scope catalog one-to-one.
 * A missing entry would let a tool through with an undefined scope,
 * which is a security regression. Throw early so dev fails to boot
 * rather than serving compromised state.
 */
function assertToolRegistryMatchesScopeCatalog(
  registry: ReadonlyArray<{ name: string }>,
): void {
  const registeredNames = new Set(registry.map((t) => t.name));
  const cataloguedNames = new Set(Object.keys(TOOL_SCOPES));

  const missingFromRegistry: string[] = [];
  for (const name of cataloguedNames) {
    if (!registeredNames.has(name)) missingFromRegistry.push(name);
  }
  const missingFromCatalog: string[] = [];
  for (const name of registeredNames) {
    if (!cataloguedNames.has(name)) missingFromCatalog.push(name);
  }

  if (missingFromRegistry.length > 0 || missingFromCatalog.length > 0) {
    throw new Error(
      `[mcp] tool registry / scope catalog drift detected. ` +
        `Missing from registry: [${missingFromRegistry.join(", ")}]. ` +
        `Missing from scope catalog: [${missingFromCatalog.join(", ")}].`,
    );
  }
}

export function registerAllToolsAndResources(server: McpServer): void {
  const tools = buildToolRegistry();
  assertToolRegistryMatchesScopeCatalog(tools);

  for (const tool of tools) {
    // The SDK's registerTool generic infers a callback signature from the
    // raw input shape, which we can't statically type because tools'
    // schemas vary across the registry. Cast the (server, cb) pair to a
    // permissive shape — the runtime behavior is unchanged and the
    // wrapper preserves the contract.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (server.registerTool as any)(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputShape,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      async (args: any, extra: any) =>
        invokeToolWithMiddleware({
          toolName: tool.name,
          args,
          extra,
          handler: tool.handler,
        }),
    );
  }

  const resources = getAllResources();
  for (const resource of resources) {
    if (resource.isTemplate) {
      server.registerResource(
        resource.name,
        new ResourceTemplate(resource.uriTemplate, { list: undefined }),
        {
          description: resource.description,
          mimeType: resource.mimeType,
        },
        async (uri, variables, extra) =>
          invokeResourceWithMiddleware({
            resource,
            uri,
            params: variables as Record<string, string>,
            extra,
          }),
      );
    } else {
      server.registerResource(
        resource.name,
        resource.uriTemplate,
        {
          description: resource.description,
          mimeType: resource.mimeType,
        },
        async (uri, extra) =>
          invokeResourceWithMiddleware({
            resource,
            uri,
            params: {},
            extra,
          }),
      );
    }
  }

  console.info(
    `[mcp] registered ${tools.length} tools, ${resources.length} resources`,
  );
}
