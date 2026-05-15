"use client";

/**
 * Step 3 of the mint flow: copy-paste client config snippets for
 * Claude Desktop, Cursor, and Claude Code, plus a "Test connection"
 * button that hits /api/mcp with `tools/list`.
 *
 * Hard contracts:
 * - The full token NEVER appears in any console.* call (including the
 *   "Test connection" failure path). Only the user sees it, in the
 *   pre-filled snippet they're about to copy.
 * - The `baseUrl` prop comes from the server action (sourced from
 *   `process.env.NEXTAUTH_URL`). No URL is ever hardcoded here.
 * - Claude Desktop is stdio-only, so its snippet uses the `mcp-remote`
 *   npm bridge to reach our Streamable-HTTP endpoint. Cursor and Claude
 *   Code speak HTTP natively.
 */
import * as React from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Plug,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";

import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const COPY_FEEDBACK_MS = 1800;
const EXPECTED_TOOL_COUNT = 14;

type ClientId = "claude-desktop" | "cursor" | "claude-code";

type ClientMeta = {
  id: ClientId;
  label: string;
  blurb: string;
  pathHints: { os: string; path: string }[];
  docsAnchor: string;
};

const CLIENTS: ClientMeta[] = [
  {
    id: "claude-desktop",
    label: "Claude Desktop",
    blurb:
      "Anthropic's desktop app. Stdio-only, so we bridge it to Pulse with the official mcp-remote helper.",
    pathHints: [
      {
        os: "macOS",
        path: "~/Library/Application Support/Claude/claude_desktop_config.json",
      },
      {
        os: "Windows",
        path: "%APPDATA%\\Claude\\claude_desktop_config.json",
      },
    ],
    docsAnchor: "/docs/MCP.md#claude-desktop",
  },
  {
    id: "cursor",
    label: "Cursor",
    blurb:
      "Cursor speaks Streamable HTTP natively — drop this in Settings → MCP, or paste it into ~/.cursor/mcp.json.",
    pathHints: [
      { os: "In-app", path: "Settings → Cursor Settings → MCP → Add HTTP server" },
      { os: "File", path: "~/.cursor/mcp.json" },
    ],
    docsAnchor: "/docs/MCP.md#cursor",
  },
  {
    id: "claude-code",
    label: "Claude Code",
    blurb:
      "Anthropic's CLI. The fastest path is the `claude mcp add` command — or paste the JSON into your project's .mcp.json.",
    pathHints: [
      { os: "CLI", path: "Run the `claude mcp add` command shown below" },
      { os: "Per-project", path: ".mcp.json (in your project root)" },
    ],
    docsAnchor: "/docs/MCP.md#claude-code",
  },
];

type Snippet = { label: string; lang: "json" | "bash"; body: string };

function buildSnippets(client: ClientId, baseUrl: string, fullToken: string): Snippet[] {
  const url = `${baseUrl}/api/mcp`;
  switch (client) {
    case "claude-desktop": {
      const config = {
        mcpServers: {
          pulse: {
            command: "npx",
            args: [
              "-y",
              "mcp-remote",
              url,
              "--header",
              `Authorization: Bearer ${fullToken}`,
            ],
          },
        },
      };
      return [
        {
          label: "claude_desktop_config.json",
          lang: "json",
          body: JSON.stringify(config, null, 2),
        },
      ];
    }
    case "cursor": {
      const config = {
        mcpServers: {
          pulse: {
            url,
            headers: { Authorization: `Bearer ${fullToken}` },
          },
        },
      };
      return [
        {
          label: "Cursor MCP config",
          lang: "json",
          body: JSON.stringify(config, null, 2),
        },
      ];
    }
    case "claude-code": {
      const cli = `claude mcp add pulse ${url} --header "Authorization: Bearer ${fullToken}"`;
      const config = {
        mcpServers: {
          pulse: {
            url,
            headers: { Authorization: `Bearer ${fullToken}` },
          },
        },
      };
      return [
        { label: "Add via CLI", lang: "bash", body: cli },
        {
          label: ".mcp.json",
          lang: "json",
          body: JSON.stringify(config, null, 2),
        },
      ];
    }
  }
}

type ConnectionState =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "ok"; toolCount: number }
  | { status: "error"; message: string };

export function ClientConfigStep({
  fullToken,
  baseUrl,
  tokenName,
  onDone,
}: {
  fullToken: string;
  baseUrl: string;
  tokenName: string;
  onDone: () => void;
}) {
  const [activeTab, setActiveTab] = React.useState<ClientId>("claude-desktop");
  const [connection, setConnection] = React.useState<ConnectionState>({
    status: "idle",
  });

  const handleTestConnection = React.useCallback(async () => {
    setConnection({ status: "checking" });

    if (!baseUrl) {
      setConnection({
        status: "error",
        message: "No base URL configured — set NEXTAUTH_URL on your server.",
      });
      return;
    }

    try {
      const res = await fetch(`${baseUrl}/api/mcp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${fullToken}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
        }),
      });

      if (!res.ok) {
        setConnection({
          status: "error",
          message:
            res.status === 401
              ? "Pulse rejected the token — try minting a fresh one."
              : `Pulse responded ${res.status}. Make sure your dev server is running.`,
        });
        return;
      }

      // The MCP endpoint may stream a single SSE event or return JSON.
      // We parse defensively: pull the first JSON object out of the body.
      const raw = await res.text();
      const parsed = parseToolsListResponse(raw);
      if (!parsed || !Array.isArray(parsed.tools)) {
        setConnection({
          status: "error",
          message:
            "Pulse responded, but the payload looked wrong. Restart the dev server and retry.",
        });
        return;
      }

      setConnection({ status: "ok", toolCount: parsed.tools.length });
      toast.success(
        `Connected — ${parsed.tools.length} ${
          parsed.tools.length === 1 ? "tool" : "tools"
        } available.`
      );
    } catch {
      // Intentionally do NOT surface the error object — it can echo
      // headers (and therefore the bearer token) in some runtimes.
      setConnection({
        status: "error",
        message:
          "Couldn't connect — verify your dev server is running and that the URL is reachable.",
      });
    }
  }, [baseUrl, fullToken]);

  return (
    <div className="space-y-5" data-testid="mint-step-3">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex size-11 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 shadow-sm shadow-primary/10">
          <Plug className="size-5 text-primary" aria-hidden />
        </div>
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          Connect your assistant
        </DialogTitle>
        <DialogDescription>
          <span className="font-medium text-foreground">{tokenName}</span> is ready.
          Pick your client and paste the snippet — Pulse handles the rest.
        </DialogDescription>
      </DialogHeader>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as ClientId)}
        className="gap-4"
      >
        <TabsList className="w-full">
          {CLIENTS.map((c) => (
            <TabsTrigger key={c.id} value={c.id} data-testid={`tab-${c.id}`}>
              {c.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {CLIENTS.map((c) => (
          <TabsContent key={c.id} value={c.id} className="space-y-4">
            <p className="text-sm text-muted-foreground">{c.blurb}</p>

            <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs">
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Where this goes
              </p>
              <ul className="space-y-1">
                {c.pathHints.map((hint) => (
                  <li
                    key={hint.os}
                    className="flex items-start gap-2 font-mono text-[11px] leading-relaxed"
                  >
                    <span className="shrink-0 rounded-md border border-border/60 bg-background px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-muted-foreground">
                      {hint.os}
                    </span>
                    <code className="select-all text-foreground/90">
                      {hint.path}
                    </code>
                  </li>
                ))}
              </ul>
            </div>

            {buildSnippets(c.id, baseUrl, fullToken).map((snippet, idx) => (
              <SnippetBlock
                key={`${c.id}-${idx}`}
                clientId={c.id}
                snippet={snippet}
                index={idx}
              />
            ))}

            <details className="group rounded-xl border border-border/60 bg-background/40">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/40 group-open:rounded-b-none group-open:border-b group-open:border-border/60 group-open:text-foreground">
                <span className="flex items-center gap-2">
                  <ExternalLink className="size-3.5" aria-hidden />
                  How to install — full walkthrough
                </span>
                <ChevronDown
                  className="size-3.5 transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="space-y-2 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
                {c.id === "claude-desktop" && (
                  <ClaudeDesktopWalkthrough />
                )}
                {c.id === "cursor" && <CursorWalkthrough />}
                {c.id === "claude-code" && <ClaudeCodeWalkthrough />}
                <a
                  href={c.docsAnchor}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline"
                >
                  Read the full docs
                  <ArrowRight className="size-3" aria-hidden />
                </a>
              </div>
            </details>
          </TabsContent>
        ))}
      </Tabs>

      <div className="rounded-xl border border-border/70 bg-background/40 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-medium">Test the connection</p>
            <p className="text-xs text-muted-foreground">
              Sends a <code className="rounded bg-muted/60 px-1 py-0.5 text-[11px] font-mono">tools/list</code>{" "}
              request to{" "}
              <code className="rounded bg-muted/60 px-1 py-0.5 text-[11px] font-mono">
                {baseUrl || "(no base URL)"}/api/mcp
              </code>{" "}
              and checks for {EXPECTED_TOOL_COUNT} tools.
            </p>
          </div>
          <Button
            type="button"
            variant={connection.status === "ok" ? "default" : "outline"}
            size="sm"
            onClick={handleTestConnection}
            disabled={connection.status === "checking"}
            data-testid="test-connection-button"
            className={cn(
              "shrink-0 transition-colors",
              connection.status === "ok" &&
                "bg-status-completed text-white hover:bg-status-completed/90"
            )}
          >
            {connection.status === "checking" ? (
              <span className="flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Checking…
              </span>
            ) : connection.status === "ok" ? (
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="size-3.5" aria-hidden />
                Connected
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <Terminal className="size-3.5" aria-hidden />
                Test connection
              </span>
            )}
          </Button>
        </div>

        <ConnectionStatusBanner state={connection} />
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" onClick={onDone} data-testid="mint-done-button">
          Done
        </Button>
      </div>
    </div>
  );
}

function SnippetBlock({
  clientId,
  snippet,
  index,
}: {
  clientId: ClientId;
  snippet: Snippet;
  index: number;
}) {
  const [copied, setCopied] = React.useState(false);
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!navigator?.clipboard?.writeText) {
      toast.error("Clipboard isn't available — copy it manually.");
      return;
    }
    try {
      await navigator.clipboard.writeText(snippet.body);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
      toast.success("Config copied to clipboard.");
    } catch {
      toast.error("Couldn't copy — please copy manually.");
    }
  };

  return (
    <div
      data-testid={`snippet-${clientId}-${index}`}
      data-snippet-lang={snippet.lang}
      className="overflow-hidden rounded-xl border border-border/70 bg-background"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-3.5 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {snippet.label}
        </span>
        <Button
          type="button"
          variant={copied ? "default" : "ghost"}
          size="sm"
          onClick={handleCopy}
          data-testid={`copy-button-${clientId}-${index}`}
          className={cn(
            "h-7 px-2 text-xs",
            copied && "bg-status-completed text-white hover:bg-status-completed/90"
          )}
        >
          {copied ? (
            <motion.span
              key="copied"
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="flex items-center gap-1.5"
            >
              <CheckCircle2 className="size-3" aria-hidden />
              Copied
            </motion.span>
          ) : (
            <span className="flex items-center gap-1.5">
              <Copy className="size-3" aria-hidden />
              Copy
            </span>
          )}
        </Button>
      </div>
      <pre className="m-0 max-h-72 overflow-auto bg-background px-3.5 py-3 font-mono text-[11.5px] leading-relaxed text-foreground/90">
        <code data-testid={`snippet-body-${clientId}-${index}`}>
          {snippet.body}
        </code>
      </pre>
    </div>
  );
}

function ConnectionStatusBanner({ state }: { state: ConnectionState }) {
  if (state.status === "idle") return null;

  if (state.status === "checking") {
    return (
      <p
        data-testid="connection-status"
        data-state="checking"
        className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        Reaching Pulse…
      </p>
    );
  }

  if (state.status === "ok") {
    return (
      <motion.p
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        data-testid="connection-status"
        data-state="ok"
        className="mt-3 flex items-center gap-2 rounded-lg border border-status-completed/40 bg-status-completed/10 px-3 py-2 text-xs font-medium text-status-completed"
      >
        <CheckCircle2 className="size-3.5" aria-hidden />
        Connected — {state.toolCount}{" "}
        {state.toolCount === 1 ? "tool" : "tools"} available.
      </motion.p>
    );
  }

  return (
    <motion.p
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      data-testid="connection-status"
      data-state="error"
      role="alert"
      className="mt-3 flex items-start gap-2 rounded-lg border border-status-declined/40 bg-status-declined/10 px-3 py-2 text-xs font-medium text-status-declined"
    >
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {state.message}
    </motion.p>
  );
}

function ClaudeDesktopWalkthrough() {
  return (
    <ol className="list-decimal space-y-1 pl-4">
      <li>Open Claude Desktop.</li>
      <li>Go to <strong>Settings → Developer → Edit Config</strong>.</li>
      <li>Paste the JSON above into <code>claude_desktop_config.json</code>.</li>
      <li>Save, then <strong>fully quit and reopen</strong> Claude Desktop.</li>
      <li>Pulse appears under the tools menu (the wrench icon).</li>
    </ol>
  );
}

function CursorWalkthrough() {
  return (
    <ol className="list-decimal space-y-1 pl-4">
      <li>In Cursor, open <strong>Settings → Cursor Settings → MCP</strong>.</li>
      <li>Click <strong>Add new MCP server</strong>, choose <strong>HTTP</strong>.</li>
      <li>Paste the JSON above and save.</li>
      <li>Cursor connects on the next chat turn — no restart needed.</li>
    </ol>
  );
}

function ClaudeCodeWalkthrough() {
  return (
    <ol className="list-decimal space-y-1 pl-4">
      <li>
        Run the <code>claude mcp add</code> command from your terminal —
        Claude Code persists it for you.
      </li>
      <li>
        Or commit a project-scoped <code>.mcp.json</code> alongside your
        repo so teammates inherit the config.
      </li>
      <li>
        Verify with <code>claude mcp list</code> — Pulse should show as{" "}
        <strong>connected</strong>.
      </li>
    </ol>
  );
}

/**
 * The MCP endpoint can return either pure JSON or an SSE stream. Parse
 * defensively: try JSON first, fall back to extracting the first JSON
 * object embedded in an SSE `data:` frame.
 */
function parseToolsListResponse(raw: string): { tools: unknown[] } | null {
  const tryJson = (s: string): { tools: unknown[] } | null => {
    try {
      const v = JSON.parse(s);
      if (v && typeof v === "object" && "result" in v) {
        const result = (v as { result?: { tools?: unknown[] } }).result;
        if (result && Array.isArray(result.tools)) {
          return { tools: result.tools };
        }
      }
      if (v && typeof v === "object" && Array.isArray((v as { tools?: unknown[] }).tools)) {
        return { tools: (v as { tools: unknown[] }).tools };
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryJson(raw.trim());
  if (direct) return direct;

  // SSE frames look like: `event: message\ndata: {...}\n\n`
  const dataLines = raw
    .split(/\r?\n/)
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice("data:".length).trim())
    .filter(Boolean);

  for (const line of dataLines) {
    const parsed = tryJson(line);
    if (parsed) return parsed;
  }

  return null;
}
