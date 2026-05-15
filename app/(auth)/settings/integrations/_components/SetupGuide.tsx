"use client";

/**
 * Claude Desktop setup guide. Used in two places:
 *
 *  - Page-level (`variant="page"`): pre-mint friendly walkthrough that
 *    lives on the integrations page itself. Renders a `<YOUR_TOKEN>`
 *    placeholder in the JSON snippet and disables the copy button until
 *    the user mints. Includes a "Generate Your Token" CTA that opens
 *    the existing MintDialog via `onGenerateToken`.
 *  - Mint-dialog step 3 (`variant="mint"`): post-mint guide with the
 *    real bearer token pre-filled in the snippet.
 *
 * Hard contracts:
 *  - The full bearer token NEVER appears in any console.* call here.
 *  - In `variant="page"` mode there is NO `fullToken` prop, so the
 *    component CANNOT leak a token even by accident.
 *  - `baseUrl` always comes from `process.env.NEXTAUTH_URL` server-side
 *    and is passed in via prop. We never read `window.location` — that
 *    breaks self-hosted deployments behind a different public URL.
 */
import * as React from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  FileCode,
  LifeBuoy,
  Plug,
  PowerOff,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const COPY_FEEDBACK_MS = 1800;

type OS = "macos" | "windows" | "linux";

const OS_PATHS: Record<
  OS,
  { label: string; path: string; reveal: { label: string; cmd: string } }
> = {
  macos: {
    label: "macOS",
    path: "~/Library/Application Support/Claude/claude_desktop_config.json",
    reveal: {
      label: "Reveal in Finder",
      cmd: 'open "$HOME/Library/Application Support/Claude/"',
    },
  },
  windows: {
    label: "Windows",
    path: "%APPDATA%\\Claude\\claude_desktop_config.json",
    reveal: {
      label: "Open in Explorer",
      cmd: 'explorer "%APPDATA%\\Claude"',
    },
  },
  linux: {
    label: "Linux",
    path: "~/.config/Claude/claude_desktop_config.json",
    reveal: {
      label: "Open in file manager",
      cmd: 'xdg-open "$HOME/.config/Claude/"',
    },
  },
};

function detectOS(): OS {
  if (typeof navigator === "undefined") return "macos";
  const p = `${navigator.platform} ${navigator.userAgent}`.toLowerCase();
  if (p.includes("mac")) return "macos";
  if (p.includes("win")) return "windows";
  if (p.includes("linux")) return "linux";
  return "macos";
}

function buildConfig(baseUrl: string, token: string) {
  return {
    mcpServers: {
      "feedback-center": {
        command: "npx",
        args: [
          "-y",
          "mcp-remote",
          `${baseUrl}/api/mcp`,
          "--header",
          `Authorization: Bearer ${token}`,
        ],
      },
    },
  };
}

export type SetupGuideProps = {
  baseUrl: string;
  fullToken?: string;
  variant?: "page" | "mint";
  tokenName?: string;
  onGenerateToken?: () => void;
};

export function SetupGuide({
  baseUrl,
  fullToken,
  variant = "page",
  tokenName,
  onGenerateToken,
}: SetupGuideProps) {
  const isMint = variant === "mint";
  const hasToken = Boolean(fullToken);

  const [os, setOs] = React.useState<OS>("macos");
  React.useEffect(() => {
    setOs(detectOS());
  }, []);

  const [configCopied, setConfigCopied] = React.useState(false);

  const tokenForSnippet = fullToken ?? "<YOUR_TOKEN>";
  const effectiveBaseUrl = baseUrl || "https://your-pulse.example.com";
  const config = buildConfig(effectiveBaseUrl, tokenForSnippet);
  const configBody = JSON.stringify(config, null, 2);

  return (
    <div
      data-slot="setup-guide"
      data-variant={variant}
      className="space-y-5"
    >
      <header className="space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 shadow-sm shadow-primary/10">
            <Plug className="size-3.5 text-primary" aria-hidden />
          </span>
          <h3
            className={cn(
              "font-semibold tracking-tight",
              isMint ? "text-xl" : "text-lg"
            )}
          >
            {isMint ? (
              <>
                Connect Claude Desktop to{" "}
                <span className="text-primary">
                  {tokenName || "your token"}
                </span>
              </>
            ) : (
              <>Use Feedback Center from Claude Desktop in 5 steps</>
            )}
          </h3>
        </div>
        <p className="text-sm text-muted-foreground">
          {isMint
            ? "Your token is in the snippet below — copy and paste in 60 seconds."
            : "We'll generate a token in step 2. Don't worry — you'll only see it once."}
        </p>
      </header>

      <ol className="relative space-y-6" data-testid="setup-guide-steps">
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-2 left-[15px] top-2 w-px bg-gradient-to-b from-border via-border to-transparent"
        />

        <Step
          number={1}
          icon={<FileCode className="size-3.5" aria-hidden />}
          title="Open the config file"
        >
          <p className="text-sm text-muted-foreground">
            Edit{" "}
            <code className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[11.5px]">
              claude_desktop_config.json
            </code>{" "}
            on your machine. If it doesn&rsquo;t exist yet, create it.
          </p>

          <Tabs
            value={os}
            onValueChange={(v) => setOs(v as OS)}
            className="mt-3 gap-3"
          >
            <TabsList className="h-8">
              {(Object.keys(OS_PATHS) as OS[]).map((id) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="text-xs"
                  data-testid={`setup-os-${id}`}
                >
                  {OS_PATHS[id].label}
                </TabsTrigger>
              ))}
            </TabsList>
            {(Object.keys(OS_PATHS) as OS[]).map((id) => (
              <TabsContent key={id} value={id} className="space-y-2">
                <CopyRow
                  label="Path"
                  body={OS_PATHS[id].path}
                  testId={`setup-path-${id}`}
                />
                <CopyRow
                  label={OS_PATHS[id].reveal.label}
                  body={OS_PATHS[id].reveal.cmd}
                  testId={`setup-reveal-${id}`}
                />
              </TabsContent>
            ))}
          </Tabs>
        </Step>

        <Step
          number={2}
          icon={<ClipboardPaste className="size-3.5" aria-hidden />}
          title="Paste this config"
          done={isMint && configCopied}
        >
          <p className="text-sm text-muted-foreground">
            We use{" "}
            <code className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[11px]">
              mcp-remote
            </code>{" "}
            because Claude Desktop only speaks stdio — this bridges it to our
            HTTPS endpoint.
          </p>

          {!hasToken ? (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary">
              <Sparkles className="size-3" aria-hidden />
              We&rsquo;ll fill{" "}
              <code className="font-mono">&lt;YOUR_TOKEN&gt;</code> in once you
              generate a token
            </div>
          ) : null}

          <SnippetBlock
            label="claude_desktop_config.json"
            body={configBody}
            disabled={!hasToken}
            disabledTip="Generate a token first"
            testId="setup-snippet-config"
            onCopy={() => setConfigCopied(true)}
          />
        </Step>

        <Step
          number={3}
          icon={<PowerOff className="size-3.5" aria-hidden />}
          title="Save and fully quit Claude Desktop"
        >
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            <li className="flex items-start gap-1.5">
              <span
                aria-hidden
                className="mt-2 inline-block size-1 shrink-0 rounded-full bg-muted-foreground/50"
              />
              <span>
                <span className="font-medium text-foreground">macOS:</span>{" "}
                press <Kbd>⌘ Q</Kbd> — closing the window isn&rsquo;t enough.
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span
                aria-hidden
                className="mt-2 inline-block size-1 shrink-0 rounded-full bg-muted-foreground/50"
              />
              <span>
                <span className="font-medium text-foreground">Windows:</span>{" "}
                right-click the system-tray icon →{" "}
                <span className="font-medium">Quit</span>.
              </span>
            </li>
          </ul>
        </Step>

        <Step
          number={4}
          icon={<RotateCcw className="size-3.5" aria-hidden />}
          title="Reopen Claude Desktop"
        >
          <p className="text-sm text-muted-foreground">
            First start may take 5–10 seconds while it pulls Feedback Center tools.
          </p>
        </Step>

        <Step
          number={5}
          icon={<CheckCircle2 className="size-3.5" aria-hidden />}
          title="Verify it's connected"
        >
          <p className="text-sm text-muted-foreground">
            In the chat input area, look for the{" "}
            <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 font-mono text-[11px]">
              🔌 tools
            </span>{" "}
            indicator. Click it — you should see{" "}
            <code className="rounded bg-muted/60 px-1 py-0.5 font-mono text-[11px]">
              feedback-center
            </code>{" "}
            with a green dot.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">Or just ask Claude:</p>
          <SnippetBlock
            label="Test prompt"
            body="What Feedback Center tools do you have?"
            mono={false}
            testId="setup-snippet-prompt"
          />
        </Step>
      </ol>

      <Troubleshooting baseUrl={effectiveBaseUrl} />

      {!isMint && onGenerateToken ? (
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
          <Button
            type="button"
            size="lg"
            onClick={onGenerateToken}
            data-testid="setup-guide-generate-token"
          >
            Generate Your Token
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function Step({
  number,
  icon,
  title,
  done,
  children,
}: {
  number: number;
  icon?: React.ReactNode;
  title: string;
  done?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="relative pl-11" data-testid={`setup-step-${number}`}>
      <span
        aria-hidden
        className={cn(
          "absolute left-0 top-0 flex size-8 items-center justify-center rounded-full border bg-background text-sm font-semibold shadow-sm transition-colors",
          done
            ? "border-status-completed/50 bg-status-completed/15 text-status-completed shadow-status-completed/10"
            : "border-primary/40 text-primary shadow-primary/10"
        )}
      >
        {done ? (
          <motion.span
            key="done"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            className="flex"
          >
            <Check className="size-4" aria-hidden />
          </motion.span>
        ) : (
          number
        )}
      </span>
      <div className="space-y-2 pt-1">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold tracking-tight text-foreground">
          {icon ? (
            <span className="text-muted-foreground/70" aria-hidden>
              {icon}
            </span>
          ) : null}
          {title}
        </h4>
        <div>{children}</div>
      </div>
    </li>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
      {children}
    </kbd>
  );
}

function CopyRow({
  label,
  body,
  testId,
}: {
  label: string;
  body: string;
  testId?: string;
}) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (!navigator?.clipboard?.writeText) {
      toast.error("Clipboard isn't available — copy it manually.");
      return;
    }
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Couldn't copy — please copy manually.");
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-lg border border-border/60 bg-background px-2.5 py-1.5">
      <span className="shrink-0 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <code
        className="min-w-0 flex-1 truncate font-mono text-[12px] text-foreground/90"
        data-testid={testId}
      >
        {body}
      </code>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleCopy}
        className="h-7 shrink-0 px-2 text-[11px]"
      >
        {copied ? (
          <span className="flex items-center gap-1">
            <CheckCircle2 className="size-3" aria-hidden /> Copied
          </span>
        ) : (
          <span className="flex items-center gap-1">
            <Copy className="size-3" aria-hidden /> Copy
          </span>
        )}
      </Button>
    </div>
  );
}

function SnippetBlock({
  label,
  body,
  disabled,
  disabledTip,
  testId,
  mono = true,
  onCopy,
}: {
  label: string;
  body: string;
  disabled?: boolean;
  disabledTip?: string;
  testId?: string;
  mono?: boolean;
  onCopy?: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    if (disabled) return;
    if (!navigator?.clipboard?.writeText) {
      toast.error("Clipboard isn't available — copy it manually.");
      return;
    }
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
      toast.success("Copied to clipboard.");
      onCopy?.();
    } catch {
      toast.error("Couldn't copy — please copy manually.");
    }
  };

  const button = (
    <Button
      type="button"
      variant={copied ? "default" : "ghost"}
      size="sm"
      onClick={handleCopy}
      disabled={disabled}
      data-testid={testId ? `${testId}-copy` : undefined}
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
  );

  return (
    <div
      data-testid={testId}
      className="mt-3 overflow-hidden rounded-xl border border-border/70 bg-background"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-muted/40 px-3.5 py-2">
        <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        {disabled && disabledTip ? (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="inline-flex">
                  {button}
                </span>
              </TooltipTrigger>
              <TooltipContent side="left">{disabledTip}</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          button
        )}
      </div>
      <pre
        className={cn(
          "m-0 max-h-72 overflow-auto bg-background px-3.5 py-3 text-[11.5px] leading-relaxed text-foreground/90",
          mono && "font-mono"
        )}
      >
        <code>{body}</code>
      </pre>
    </div>
  );
}

function Troubleshooting({ baseUrl }: { baseUrl: string }) {
  return (
    <details
      className="group rounded-xl border border-border/70 bg-background/40"
      data-testid="setup-troubleshooting"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/30 group-open:rounded-b-none group-open:border-b group-open:border-border/60">
        <span className="flex items-center gap-2">
          <LifeBuoy className="size-4 text-primary" aria-hidden />
          If something&rsquo;s not working
        </span>
        <ChevronDown
          className="size-4 transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <ul className="space-y-3 px-4 py-3 text-sm text-muted-foreground">
        <TroubleRow
          label={
            <>
              <code className="font-mono">npx: command not found</code>
            </>
          }
          fix={
            <>
              Install Node.js LTS from{" "}
              <a
                href="https://nodejs.org"
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary underline-offset-2 hover:underline"
              >
                nodejs.org
              </a>
              . <code className="font-mono">npx</code> ships with it.
            </>
          }
        />
        <TroubleRow
          label="Tools don't appear after restart"
          fix={
            <>
              Make sure you fully quit Claude Desktop (<Kbd>⌘ Q</Kbd> on macOS,
              system-tray <span className="font-medium">Quit</span> on Windows).
              Closing the window keeps the old process alive.
            </>
          }
        />
        <TroubleRow
          label={<>&ldquo;Invalid JSON&rdquo; error</>}
          fix={
            <>
              Validate at{" "}
              <a
                href="https://jsonlint.com"
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary underline-offset-2 hover:underline"
              >
                jsonlint.com
              </a>
              . The most common culprit is a trailing comma after the last
              field.
            </>
          }
        />
        <TroubleRow
          label={
            <>
              <code className="font-mono">401 Unauthorized</code> in the logs
            </>
          }
          fix={
            <>
              Your token may have been revoked or expired. Mint a fresh one
              above and update the config.
            </>
          }
        />
        <TroubleRow
          label="Server fails to connect"
          fix={
            <>
              Verify the URL starts with <code className="font-mono">https://</code>{" "}
              (not <code className="font-mono">http://</code>) and that{" "}
              <code className="break-all font-mono text-[11px]">
                {baseUrl}/api/mcp
              </code>{" "}
              loads in your browser. A 401 there confirms the server is
              reachable.
            </>
          }
        />
      </ul>
    </details>
  );
}

function TroubleRow({
  label,
  fix,
}: {
  label: React.ReactNode;
  fix: React.ReactNode;
}) {
  return (
    <li className="flex flex-col gap-1 sm:flex-row sm:gap-3">
      <span className="flex shrink-0 items-start gap-1.5 sm:w-44 sm:max-w-[40%]">
        <AlertTriangle
          className="mt-0.5 size-3.5 shrink-0 text-status-declined"
          aria-hidden
        />
        <span className="font-medium text-foreground">{label}</span>
      </span>
      <span className="leading-relaxed">{fix}</span>
    </li>
  );
}
