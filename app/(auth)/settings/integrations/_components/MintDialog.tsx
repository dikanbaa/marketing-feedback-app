"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SCOPES, SCOPE_DESCRIPTIONS, type Scope } from "@/lib/mcp/scopes";

import {
  mintTokenAction,
  type SerializedMintedToken,
} from "../_actions";

const EXPIRY_OPTIONS = [
  { days: 7, label: "7 days", subtitle: "Short trial" },
  { days: 30, label: "30 days", subtitle: "Recommended" },
  { days: 60, label: "60 days", subtitle: "Extended" },
  { days: 90, label: "90 days", subtitle: "Maximum" },
] as const;

type ExpiryDays = (typeof EXPIRY_OPTIONS)[number]["days"];

const READ_ENFORCEMENT_MS = 3000;
const COPY_FEEDBACK_MS = 1800;

type Step = 1 | 2 | 3;

const SCOPE_ICON: Record<Scope, React.ComponentType<{ className?: string }>> = {
  "feedback:read": ShieldCheck,
  "feedback:write": ShieldCheck,
  "feedback:admin": ShieldAlert,
};

const SCOPE_TONE: Record<Scope, string> = {
  "feedback:read":
    "border-status-progress/30 bg-status-progress/10 text-status-progress",
  "feedback:write":
    "border-status-completed/30 bg-status-completed/10 text-status-completed",
  "feedback:admin":
    "border-status-declined/40 bg-status-declined/10 text-status-declined",
};

const stepVariants = {
  enter: { opacity: 0, x: 24 },
  center: {
    opacity: 1,
    x: 0,
    transition: { type: "spring" as const, stiffness: 320, damping: 30 },
  },
  exit: { opacity: 0, x: -24, transition: { duration: 0.18 } },
};

export function MintDialog({
  open,
  onOpenChange,
  hasExistingTokens,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasExistingTokens?: boolean;
}) {
  const [step, setStep] = React.useState<Step>(1);
  const [name, setName] = React.useState("");
  const [scopes, setScopes] = React.useState<Scope[]>([
    "feedback:read",
    "feedback:write",
  ]);
  const [expiresInDays, setExpiresInDays] = React.useState<ExpiryDays>(30);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [mintedToken, setMintedToken] =
    React.useState<SerializedMintedToken | null>(null);
  const [fullToken, setFullToken] = React.useState<string | null>(null);
  const [baseUrl, setBaseUrl] = React.useState<string>("");
  const [confirmClose, setConfirmClose] = React.useState(false);

  const resetAll = React.useCallback(() => {
    setStep(1);
    setName(hasExistingTokens ? "" : "claude-desktop");
    setScopes(["feedback:read", "feedback:write"]);
    setExpiresInDays(30);
    setSubmitting(false);
    setSubmitError(null);
    setMintedToken(null);
    setFullToken(null);
    setBaseUrl("");
    setConfirmClose(false);
  }, [hasExistingTokens]);

  React.useEffect(() => {
    if (open) {
      setName(hasExistingTokens ? "" : "claude-desktop");
    }
  }, [open, hasExistingTokens]);

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      if (next) {
        onOpenChange(true);
        return;
      }
      if ((step === 2 || step === 3) && fullToken) {
        setConfirmClose(true);
        return;
      }
      onOpenChange(false);
      setTimeout(resetAll, 200);
    },
    [step, fullToken, onOpenChange, resetAll]
  );

  const confirmCloseAndDiscard = React.useCallback(() => {
    setConfirmClose(false);
    onOpenChange(false);
    setTimeout(resetAll, 200);
  }, [onOpenChange, resetAll]);

  const toggleScope = (scope: Scope) => {
    setScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const canSubmit =
    name.trim().length > 0 &&
    name.trim().length <= 64 &&
    scopes.length > 0 &&
    !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);

    const result = await mintTokenAction({
      name: name.trim(),
      scopes,
      expiresInDays,
    });

    setSubmitting(false);

    if (!result.success) {
      setSubmitError(humanizeError(result.error));
      return;
    }

    setMintedToken(result.token);
    setFullToken(result.fullToken);
    setBaseUrl(result.baseUrl);
    setStep(2);
  };

  return (
    <>
      <Dialog open={open && !confirmClose} onOpenChange={handleOpenChange}>
        <DialogContent
          className={cn(
            "overflow-hidden p-0 sm:max-w-2xl",
            step === 2 && "sm:max-w-2xl"
          )}
          showCloseButton={step !== 2}
          onEscapeKeyDown={(e) => {
            if (step === 2 && fullToken) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (step === 2 && fullToken) e.preventDefault();
          }}
        >
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-x-0 top-0 h-32 transition-opacity duration-500",
              step === 1 &&
                "bg-[radial-gradient(circle_at_50%_0%,oklch(from_var(--primary)_l_c_h/0.18),transparent_70%)]",
              step === 2 &&
                "bg-[radial-gradient(circle_at_50%_0%,oklch(from_var(--status-completed)_l_c_h/0.22),transparent_70%)]",
              step === 3 &&
                "bg-[radial-gradient(circle_at_50%_0%,oklch(from_var(--primary)_l_c_h/0.14),transparent_70%)]"
            )}
          />

          <StepIndicator step={step} />

          <div className="relative px-6 pb-6 pt-2 sm:px-8 sm:pb-8">
            <AnimatePresence mode="wait" initial={false}>
              {step === 1 && (
                <motion.div
                  key="step-1"
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  <Step1Form
                    name={name}
                    setName={setName}
                    scopes={scopes}
                    toggleScope={toggleScope}
                    expiresInDays={expiresInDays}
                    setExpiresInDays={setExpiresInDays}
                    submitting={submitting}
                    submitError={submitError}
                    canSubmit={canSubmit}
                    onSubmit={handleSubmit}
                    onCancel={() => handleOpenChange(false)}
                  />
                </motion.div>
              )}

              {step === 2 && mintedToken && fullToken && (
                <motion.div
                  key="step-2"
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  <Step2Reveal
                    token={mintedToken}
                    fullToken={fullToken}
                    onContinue={() => setStep(3)}
                  />
                </motion.div>
              )}

              {step === 3 && mintedToken && fullToken && (
                <motion.div
                  key="step-3"
                  variants={stepVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                >
                  <Step3Snippets
                    token={mintedToken}
                    fullToken={fullToken}
                    baseUrl={baseUrl}
                    onDone={() => {
                      onOpenChange(false);
                      setTimeout(resetAll, 200);
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={confirmClose}
        onOpenChange={(o) => {
          if (!o) setConfirmClose(false);
        }}
      >
        <DialogContent className="sm:max-w-md" role="alertdialog">
          <DialogHeader>
            <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="size-5" aria-hidden />
            </div>
            <DialogTitle className="pt-2">Discard this token?</DialogTitle>
            <DialogDescription>
              We&rsquo;ll never show this token again. If you haven&rsquo;t copied it
              yet, you&rsquo;ll need to revoke it and mint a new one.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setConfirmClose(false)}
            >
              Keep dialog open
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmCloseAndDiscard}
            >
              I&rsquo;ve copied it — discard
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function StepIndicator({ step }: { step: Step }) {
  return (
    <div
      data-slot="mint-step-indicator"
      className="flex items-center gap-2 border-b border-border/60 px-6 py-3 sm:px-8"
    >
      {[1, 2, 3].map((n) => {
        const active = step === n;
        const done = step > n;
        return (
          <React.Fragment key={n}>
            <div
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors",
                done && "border-status-completed/60 bg-status-completed/15 text-status-completed",
                active && "border-primary bg-primary text-primary-foreground",
                !active && !done && "border-border/70 bg-muted/40 text-muted-foreground"
              )}
              aria-current={active ? "step" : undefined}
            >
              {done ? <Check className="size-3" aria-hidden /> : n}
            </div>
            {n < 3 && (
              <div
                className={cn(
                  "h-px flex-1 transition-colors",
                  step > n ? "bg-status-completed/50" : "bg-border/60"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

function Step1Form({
  name,
  setName,
  scopes,
  toggleScope,
  expiresInDays,
  setExpiresInDays,
  submitting,
  submitError,
  canSubmit,
  onSubmit,
  onCancel,
}: {
  name: string;
  setName: (v: string) => void;
  scopes: Scope[];
  toggleScope: (s: Scope) => void;
  expiresInDays: ExpiryDays;
  setExpiresInDays: (d: ExpiryDays) => void;
  submitting: boolean;
  submitError: string | null;
  canSubmit: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-6" data-testid="mint-step-1">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-primary/10 shadow-sm shadow-primary/10">
          <KeyRound className="size-5 text-primary" aria-hidden />
        </div>
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          Generate a Personal Access Token
        </DialogTitle>
        <DialogDescription>
          Use this token from Claude Desktop, Cursor, or Claude Code to read,
          vote, comment, and create feedback on your behalf.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2">
        <label htmlFor="token-name" className="block text-sm font-medium">
          Name
        </label>
        <Input
          id="token-name"
          data-testid="mint-token-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={64}
          placeholder="e.g. claude-desktop"
          autoFocus
          required
          aria-describedby="token-name-hint"
        />
        <p id="token-name-hint" className="text-xs text-muted-foreground">
          A label so you can recognize this token later (1–64 characters).
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Scopes</legend>
        <p className="text-xs text-muted-foreground">
          Pick the smallest set of permissions your assistant needs.
        </p>
        <div className="space-y-2">
          {SCOPES.map((scope) => {
            const checked = scopes.includes(scope);
            const Icon = SCOPE_ICON[scope];
            return (
              <label
                key={scope}
                htmlFor={`scope-${scope}`}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                  checked
                    ? "border-primary/50 bg-primary/5"
                    : "border-border/70 bg-card hover:border-border hover:bg-muted/40"
                )}
              >
                <input
                  id={`scope-${scope}`}
                  data-testid={`mint-scope-${scope}`}
                  type="checkbox"
                  className="mt-0.5 size-4 accent-primary"
                  checked={checked}
                  onChange={() => toggleScope(scope)}
                  disabled={submitting}
                />
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Icon className="size-3.5 text-muted-foreground" aria-hidden />
                    <span className="text-sm font-mono font-medium">{scope}</span>
                    {scope === "feedback:admin" && (
                      <span className="inline-flex items-center rounded-md border border-status-declined/40 bg-status-declined/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-status-declined">
                        Admin only
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {SCOPE_DESCRIPTIONS[scope]}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Expiry</legend>
        <p className="text-xs text-muted-foreground">
          We cap tokens at 90 days — short-lived secrets keep you safer.
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {EXPIRY_OPTIONS.map((opt) => {
            const active = expiresInDays === opt.days;
            return (
              <label
                key={opt.days}
                htmlFor={`expiry-${opt.days}`}
                className={cn(
                  "relative cursor-pointer rounded-xl border p-3 text-center transition-all",
                  active
                    ? "border-primary bg-primary/10 shadow-sm shadow-primary/10"
                    : "border-border/70 bg-card hover:border-border hover:bg-muted/40"
                )}
              >
                <input
                  id={`expiry-${opt.days}`}
                  data-testid={`mint-expiry-${opt.days}`}
                  type="radio"
                  name="expiry"
                  className="sr-only"
                  value={opt.days}
                  checked={active}
                  onChange={() => setExpiresInDays(opt.days)}
                  disabled={submitting}
                />
                <div className="text-sm font-semibold">{opt.label}</div>
                <div className="text-[11px] text-muted-foreground">
                  {opt.subtitle}
                </div>
              </label>
            );
          })}
        </div>
      </fieldset>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{submitError}</span>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          data-testid="mint-submit"
          disabled={!canSubmit}
        >
          {submitting ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> Minting…
            </>
          ) : (
            <>
              Generate token
              <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

function Step2Reveal({
  token,
  fullToken,
  onContinue,
}: {
  token: SerializedMintedToken;
  fullToken: string;
  onContinue: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = React.useState(
    Math.ceil(READ_ENFORCEMENT_MS / 1000)
  );
  const [enabled, setEnabled] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const copyTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    const enableAt = Date.now() + READ_ENFORCEMENT_MS;
    const tick = () => {
      const remaining = Math.max(0, enableAt - Date.now());
      setSecondsLeft(Math.ceil(remaining / 1000));
      if (remaining <= 0) {
        setEnabled(true);
        return;
      }
      timer = setTimeout(tick, 250);
    };
    let timer: ReturnType<typeof setTimeout> = setTimeout(tick, 250);
    return () => clearTimeout(timer);
  }, []);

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
      await navigator.clipboard.writeText(fullToken);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
      toast.success("Token copied to clipboard.");
    } catch {
      toast.error("Couldn't copy — please copy manually.");
    }
  };

  const expiry = new Date(token.expiresAtIso);

  return (
    <div className="space-y-5" data-testid="mint-step-2">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex size-11 items-center justify-center rounded-xl border border-status-completed/40 bg-status-completed/10 shadow-sm shadow-status-completed/10">
          <Sparkles className="size-5 text-status-completed" aria-hidden />
        </div>
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          Token created
        </DialogTitle>
        <DialogDescription>
          <span className="font-medium text-foreground">{token.name}</span> is
          ready to use.
        </DialogDescription>
      </DialogHeader>

      <div
        role="alert"
        className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm"
      >
        <AlertTriangle
          className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
          aria-hidden
        />
        <div className="space-y-1">
          <p className="font-semibold text-amber-700 dark:text-amber-200">
            This is the only time we&rsquo;ll show this token. Copy it now.
          </p>
          <p className="text-xs text-amber-700/90 dark:text-amber-200/80">
            We store a one-way hash — if you lose it, you&rsquo;ll need to revoke
            and mint a new one.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Your new token
        </label>
        <div
          data-testid="full-token-display"
          data-token-prefix={token.prefix}
          className="group flex items-stretch gap-2 rounded-xl border border-border/70 bg-muted/40 p-1.5 transition-colors focus-within:border-primary/50 focus-within:bg-muted/60"
        >
          <code
            className="flex-1 select-all truncate rounded-lg bg-background/80 px-3 py-2 font-mono text-sm tracking-tight"
            title={fullToken}
          >
            {fullToken}
          </code>
          <Button
            type="button"
            variant={copied ? "default" : "outline"}
            size="sm"
            onClick={handleCopy}
            data-testid="mint-copy-button"
            className={cn(
              "shrink-0 transition-all",
              copied && "bg-status-completed text-white shadow-sm shadow-status-completed/30"
            )}
          >
            {copied ? (
              <motion.span
                key="copied"
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="flex items-center gap-1.5"
              >
                <CheckCircle2 className="size-3.5" aria-hidden />
                Copied!
              </motion.span>
            ) : (
              <span className="flex items-center gap-1.5">
                <Copy className="size-3.5" aria-hidden />
                Copy
              </span>
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border/60 bg-card/60 p-4 sm:grid-cols-3">
        <div className="space-y-1">
          <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Last 4
          </div>
          <div className="font-mono text-sm font-medium">…{token.last4}</div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Scopes
          </div>
          <div className="flex flex-wrap gap-1">
            {token.scopes.map((s) => (
              <span
                key={s}
                className={cn(
                  "inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
                  SCOPE_TONE[s]
                )}
              >
                {s.replace("feedback:", "")}
              </span>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Expires
          </div>
          <div className="text-sm font-medium" title={expiry.toISOString()}>
            {expiry.toLocaleDateString(undefined, {
              year: "numeric",
              month: "short",
              day: "numeric",
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:items-center">
        <p className="text-xs text-muted-foreground sm:mr-auto">
          {enabled ? (
            <span className="inline-flex items-center gap-1 text-status-completed">
              <CheckCircle2 className="size-3" aria-hidden />
              Ready when you&rsquo;ve copied it.
            </span>
          ) : (
            <>Take a moment to copy this token… ({secondsLeft}s)</>
          )}
        </p>
        <Button
          type="button"
          onClick={onContinue}
          disabled={!enabled}
          data-testid="mint-continue-button"
        >
          {enabled ? (
            <>
              I&rsquo;ve copied it
              <ArrowRight className="size-4" aria-hidden />
            </>
          ) : (
            <>Continue ({secondsLeft})</>
          )}
        </Button>
      </div>
    </div>
  );
}

function Step3Snippets({
  token,
  fullToken,
  baseUrl,
  onDone,
}: {
  token: SerializedMintedToken;
  fullToken: string;
  baseUrl: string;
  onDone: () => void;
}) {
  return (
    <div className="space-y-5" data-testid="mint-step-3">
      <DialogHeader className="space-y-2 text-left">
        <div className="flex size-11 items-center justify-center rounded-xl border border-border/70 bg-primary/10">
          <Sparkles className="size-5 text-primary" aria-hidden />
        </div>
        <DialogTitle className="text-2xl font-semibold tracking-tight">
          Connect your assistant
        </DialogTitle>
        <DialogDescription>
          Drop these snippets into your AI client&rsquo;s config to start using
          Pulse from natural language.
        </DialogDescription>
      </DialogHeader>

      <div
        data-testid="mint-snippets-placeholder"
        data-token-name={token.name}
        data-token-prefix={token.prefix}
        data-base-url={baseUrl}
        data-has-full-token={fullToken.length > 0 ? "yes" : "no"}
        className="rounded-xl border border-dashed border-border/70 bg-muted/30 p-6 text-center"
      >
        <p className="text-sm font-medium">Client config snippets</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Claude Desktop · Cursor · Claude Code — landing in T28.
        </p>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" onClick={onDone} data-testid="mint-done-button">
          Done
        </Button>
      </div>
    </div>
  );
}

function humanizeError(code: string): string {
  switch (code) {
    case "invalid_input":
      return "Some of the form values look off — double-check name, scopes, and expiry.";
    case "unauthorized":
      return "You need to be signed in to mint a token.";
    case "token_expiry_too_short":
      return "Pick an expiry that&rsquo;s at least a day away.";
    case "token_expiry_exceeds_cap":
      return "Tokens are capped at 90 days — pick a shorter window.";
    case "token_expiry_required":
      return "An expiry is required.";
    default:
      return "Something went wrong while minting. Please try again.";
  }
}
