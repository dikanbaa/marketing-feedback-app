"use client";

import * as React from "react";
import { motion } from "motion/react";
import { Check, Copy, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { toast } from "sonner";

import type { Scope } from "@/lib/mcp/scopes";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { RevokeConfirmDialog } from "./RevokeConfirmDialog";
import { AuditPeek } from "./AuditPeek";

export type SerializedToken = {
  id: string;
  name: string;
  prefix: string;
  last4: string;
  scopes: Scope[];
  expiresAtIso: string | null;
  lastUsedAtIso: string | null;
  createdAtIso: string;
  revokedAtIso: string | null;
};

const COPY_FEEDBACK_MS = 1800;
const DAY_MS = 86_400_000;
const WARN_WINDOW_DAYS = 7;

const SCOPE_CHIP_LABEL: Record<Scope, string> = {
  "feedback:read": "Read",
  "feedback:write": "Write",
  "feedback:admin": "Admin",
};

const SCOPE_CHIP_CLASS: Record<Scope, string> = {
  "feedback:read":
    "border-status-progress/30 bg-status-progress/10 text-status-progress",
  "feedback:write":
    "border-status-completed/30 bg-status-completed/10 text-status-completed",
  "feedback:admin":
    "border-status-declined/40 bg-status-declined/10 text-status-declined",
};

const SCOPE_CHIP_ICON: Record<Scope, React.ComponentType<{ className?: string }>> = {
  "feedback:read": ShieldCheck,
  "feedback:write": ShieldCheck,
  "feedback:admin": ShieldAlert,
};

function formatRelative(iso: string | null): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  const diffSec = Math.floor((Date.now() - then) / 1000);
  if (diffSec < 0) return formatPastFromFuture(iso);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatPastFromFuture(iso: string): string {
  return new Date(iso).toLocaleDateString();
}

function formatExpiry(iso: string | null, revokedAtIso: string | null): {
  label: string;
  isWarn: boolean;
  isExpired: boolean;
} {
  if (iso === null) {
    return { label: "Never expires", isWarn: false, isExpired: false };
  }
  const expiresMs = new Date(iso).getTime();
  const diffMs = expiresMs - Date.now();
  const diffDays = Math.ceil(diffMs / DAY_MS);

  if (revokedAtIso) {
    return { label: `Expires ${formatAbsolute(iso)}`, isWarn: false, isExpired: false };
  }
  if (diffMs <= 0) {
    return { label: "Expired", isWarn: false, isExpired: true };
  }
  if (diffDays <= 1) {
    return { label: "Expires today", isWarn: true, isExpired: false };
  }
  if (diffDays <= WARN_WINDOW_DAYS) {
    return {
      label: `Expires in ${diffDays} day${diffDays === 1 ? "" : "s"}`,
      isWarn: true,
      isExpired: false,
    };
  }
  return {
    label: `Expires ${formatAbsolute(iso)}`,
    isWarn: false,
    isExpired: false,
  };
}

function formatAbsolute(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function ScopeChip({ scope }: { scope: Scope }) {
  const Icon = SCOPE_CHIP_ICON[scope];
  return (
    <Badge
      variant="outline"
      className={cn("gap-1 px-2 py-0.5 text-[11px] font-semibold", SCOPE_CHIP_CLASS[scope])}
    >
      <Icon className="size-3" aria-hidden />
      {SCOPE_CHIP_LABEL[scope]}
    </Badge>
  );
}

function MetaPill({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "warn" | "danger";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1.5 rounded-md border border-border/60 bg-background/60 px-2 py-1 text-[11px] font-medium",
        tone === "warn" && "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
        tone === "danger" && "border-destructive/30 bg-destructive/10 text-destructive"
      )}
    >
      <span className="uppercase tracking-wide text-[10px] text-muted-foreground/80">
        {label}
      </span>
      <span className={cn(tone === "default" && "text-foreground")}>{value}</span>
    </span>
  );
}

export function TokenCard({ token }: { token: SerializedToken }) {
  const [copied, setCopied] = React.useState(false);
  const [revokeOpen, setRevokeOpen] = React.useState(false);
  const copyResetRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyResetRef.current) clearTimeout(copyResetRef.current);
    };
  }, []);

  const isRevoked = token.revokedAtIso !== null;
  const expiry = formatExpiry(token.expiresAtIso, token.revokedAtIso);

  const lastUsedLabel = formatRelative(token.lastUsedAtIso) ?? "Never used";
  const createdLabel = formatRelative(token.createdAtIso) ?? formatAbsolute(token.createdAtIso);
  const revokedLabel = token.revokedAtIso
    ? formatRelative(token.revokedAtIso) ?? formatAbsolute(token.revokedAtIso)
    : null;

  const handleCopyPrefix = async () => {
    if (!navigator?.clipboard?.writeText) {
      toast.error("Clipboard not available");
      return;
    }
    try {
      await navigator.clipboard.writeText(token.prefix);
      setCopied(true);
      toast.success("Prefix copied");
      if (copyResetRef.current) clearTimeout(copyResetRef.current);
      copyResetRef.current = setTimeout(() => setCopied(false), COPY_FEEDBACK_MS);
    } catch {
      toast.error("Couldn’t copy prefix");
    }
  };

  return (
    <motion.article
      data-slot="token-card"
      data-revoked={isRevoked || undefined}
      whileHover={isRevoked ? undefined : { y: -2 }}
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      className={cn(
        "group relative flex flex-col gap-4 rounded-xl border border-border/70 bg-card p-5 shadow-sm transition-colors duration-200",
        "focus-within:border-primary/40 hover:border-primary/30",
        isRevoked && "opacity-70 grayscale"
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-base font-semibold tracking-tight">
              {token.name}
            </h3>
            {isRevoked ? (
              <Badge
                variant="outline"
                className="gap-1 border-destructive/40 bg-destructive/10 px-2 text-[11px] font-semibold text-destructive"
              >
                <ShieldX className="size-3" aria-hidden />
                Revoked{revokedLabel ? ` ${revokedLabel}` : ""}
              </Badge>
            ) : expiry.isExpired ? (
              <Badge
                variant="outline"
                className="gap-1 border-destructive/40 bg-destructive/10 px-2 text-[11px] font-semibold text-destructive"
              >
                Expired
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Created {createdLabel}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5" aria-label="Token scopes">
          {token.scopes.map((scope) => (
            <ScopeChip key={scope} scope={scope} />
          ))}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border/70 bg-muted/40 px-3 py-2">
        <code className="font-mono text-xs font-medium tracking-tight text-foreground">
          {token.prefix}
        </code>
        <span className="font-mono text-xs text-muted-foreground" aria-hidden>
          ····
        </span>
        <code
          className="font-mono text-xs text-muted-foreground"
          aria-label={`Last four characters ${token.last4}`}
        >
          {token.last4}
        </code>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          onClick={handleCopyPrefix}
          className="ml-auto"
          aria-label={copied ? "Prefix copied" : "Copy token prefix"}
        >
          {copied ? (
            <Check className="size-3.5 text-status-completed" aria-hidden />
          ) : (
            <Copy className="size-3.5" aria-hidden />
          )}
        </Button>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <MetaPill label="Last used" value={lastUsedLabel} />
          <MetaPill
            label="Status"
            value={expiry.label}
            tone={expiry.isExpired ? "danger" : expiry.isWarn ? "warn" : "default"}
          />
        </div>
        {isRevoked ? (
          <Button type="button" size="sm" variant="ghost" disabled>
            Revoked
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setRevokeOpen(true)}
          >
            Revoke
          </Button>
        )}
      </footer>

      <AuditPeek tokenId={token.id} />

      <RevokeConfirmDialog
        open={revokeOpen}
        onOpenChange={setRevokeOpen}
        tokenId={token.id}
        tokenName={token.name}
      />
    </motion.article>
  );
}
