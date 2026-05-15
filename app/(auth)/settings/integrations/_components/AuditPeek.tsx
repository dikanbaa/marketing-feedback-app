"use client";

import * as React from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  ShieldAlert,
  Timer,
} from "lucide-react";
import type { McpAuditLog, McpAuditOutcome } from "@prisma/client";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { getTokenAuditAction } from "../_actions";

const RELATIVE_THRESHOLDS = [
  { unit: "y" as const, ms: 31_536_000_000 },
  { unit: "mo" as const, ms: 2_592_000_000 },
  { unit: "d" as const, ms: 86_400_000 },
  { unit: "h" as const, ms: 3_600_000 },
  { unit: "m" as const, ms: 60_000 },
];

function formatRelative(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  if (Number.isNaN(diffMs)) return "—";
  if (diffMs < 0) return "just now";
  if (diffMs < 60_000) return "just now";

  for (const t of RELATIVE_THRESHOLDS) {
    if (diffMs >= t.ms) {
      const value = Math.floor(diffMs / t.ms);
      return `${value}${t.unit} ago`;
    }
  }
  return "just now";
}

function formatAbsolute(date: Date): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

const OUTCOME_PRESENTATION: Record<
  McpAuditOutcome,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    classes: string;
  }
> = {
  SUCCESS: {
    label: "Success",
    icon: CheckCircle2,
    classes:
      "border-status-completed/30 bg-status-completed/10 text-status-completed",
  },
  DENIED_AUTH: {
    label: "Auth denied",
    icon: Lock,
    classes:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
  DENIED_SCOPE: {
    label: "Scope denied",
    icon: ShieldAlert,
    classes:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
  DENIED_RATE: {
    label: "Rate limited",
    icon: Timer,
    classes:
      "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  INVALID_INPUT: {
    label: "Invalid input",
    icon: AlertTriangle,
    classes:
      "border-border/60 bg-muted text-muted-foreground",
  },
  DOWNSTREAM_ERROR: {
    label: "Server error",
    icon: AlertTriangle,
    classes:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

function OutcomeBadge({ outcome }: { outcome: McpAuditOutcome }) {
  const preset = OUTCOME_PRESENTATION[outcome];
  const Icon = preset.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide",
        preset.classes
      )}
    >
      <Icon className="size-3" aria-hidden />
      {preset.label}
    </span>
  );
}

function AuditRow({ row }: { row: McpAuditLog }) {
  const date = new Date(row.createdAt);
  const relative = formatRelative(date);
  const absolute = formatAbsolute(date);

  return (
    <li
      data-slot="audit-row"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border/40 bg-background/40 px-3 py-2 text-xs"
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <time
            dateTime={date.toISOString()}
            className="min-w-16 font-mono text-[11px] tabular-nums text-muted-foreground"
          >
            {relative}
          </time>
        </TooltipTrigger>
        <TooltipContent side="top">{absolute}</TooltipContent>
      </Tooltip>

      <code className="min-w-0 truncate font-mono text-[12px] font-medium text-foreground">
        {row.toolName}
      </code>

      <OutcomeBadge outcome={row.outcome} />

      <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-muted-foreground">
        <Clock className="size-3" aria-hidden />
        {row.latencyMs}ms
      </span>
    </li>
  );
}

function AuditSkeleton() {
  return (
    <ul className="space-y-1.5" aria-label="Loading recent activity">
      {[0, 1, 2].map((i) => (
        <li key={i} className="flex items-center gap-3 rounded-md border border-border/40 bg-background/40 px-3 py-2">
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-4 w-16 rounded-md" />
          <Skeleton className="ml-auto h-3 w-10" />
        </li>
      ))}
    </ul>
  );
}

export function AuditPeek({ tokenId }: { tokenId: string }) {
  const [expanded, setExpanded] = React.useState(false);
  const [rows, setRows] = React.useState<McpAuditLog[] | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadRows = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await getTokenAuditAction({ tokenId, limit: 25 });
      setRows(next);
    } catch {
      setError("Couldn’t load activity. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }, [tokenId]);

  const handleToggle = React.useCallback(() => {
    setExpanded((prev) => {
      const next = !prev;
      if (next && rows === null && !loading) {
        void loadRows();
      }
      return next;
    });
  }, [rows, loading, loadRows]);

  return (
    <TooltipProvider>
      <div data-slot="audit-peek" className="border-t border-border/50 pt-3">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={expanded}
          aria-controls={`audit-panel-${tokenId}`}
          className={cn(
            "group inline-flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-xs font-medium text-muted-foreground transition-colors",
            "hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Activity className="size-3.5" aria-hidden />
            Recent activity
            {rows && rows.length > 0 ? (
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-mono tabular-nums text-muted-foreground/80">
                {rows.length}
              </span>
            ) : null}
          </span>
          <ChevronDown
            className={cn(
              "size-3.5 transition-transform duration-200",
              expanded && "rotate-180"
            )}
            aria-hidden
          />
        </button>

        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.div
              key="panel"
              id={`audit-panel-${tokenId}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 0.61, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="pt-3">
                {loading && rows === null ? (
                  <AuditSkeleton />
                ) : error ? (
                  <div className="flex flex-col gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-destructive">
                    <span>{error}</span>
                    <button
                      type="button"
                      onClick={loadRows}
                      className="self-start text-[11px] font-semibold underline-offset-2 hover:underline"
                    >
                      Retry
                    </button>
                  </div>
                ) : rows && rows.length === 0 ? (
                  <p className="rounded-md border border-dashed border-border/60 bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
                    No recent activity yet — calls from your AI client will
                    appear here.
                  </p>
                ) : rows ? (
                  <ul className="space-y-1.5">
                    {rows.map((row) => (
                      <AuditRow key={row.id} row={row} />
                    ))}
                  </ul>
                ) : null}
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </TooltipProvider>
  );
}
