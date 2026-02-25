import * as React from "react";
import { CheckCircle2, ExternalLink, Loader2, XCircle } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { SubstrateSwarmTask } from "@/lib/substrate/types";

// ─── Status configuration ────────────────────────────────────

type TaskStatusKey = SubstrateSwarmTask["status"];

const STATUS_CONFIG: Record<
  TaskStatusKey,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClassName: string;
    badgeClassName: string;
    timePrefix: string;
  }
> = {
  pending: {
    label: "Queued\u2026",
    icon: Loader2,
    iconClassName: "",
    badgeClassName: "bg-muted text-muted-foreground border-border",
    timePrefix: "Queued",
  },
  running: {
    label: "Running",
    icon: Loader2,
    iconClassName: "animate-spin",
    badgeClassName:
      "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400 dark:border-blue-400/20",
    timePrefix: "Started",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    iconClassName: "",
    badgeClassName:
      "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 dark:text-emerald-400 dark:border-emerald-400/20",
    timePrefix: "Completed",
  },
  failed: {
    label: "Failed",
    icon: XCircle,
    iconClassName: "",
    badgeClassName:
      "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400 dark:border-red-400/20",
    timePrefix: "Failed",
  },
  cancelled: {
    label: "Cancelled",
    icon: XCircle,
    iconClassName: "",
    badgeClassName:
      "bg-amber-500/10 text-amber-600 border-amber-500/20 dark:text-amber-400 dark:border-amber-400/20",
    timePrefix: "Cancelled",
  },
};

// ─── Helpers ─────────────────────────────────────────────────

function formatRelativeTime(dateString: string): string {
  const diffSec = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(dateString).toLocaleDateString();
}

function getRelevantTimestamp(task: SubstrateSwarmTask): string | null {
  switch (task.status) {
    case "completed":
    case "failed":
      return task.completed_at ?? task.started_at ?? task.created_at;
    case "running":
      return task.started_at ?? task.created_at;
    case "pending":
    case "cancelled":
      return task.created_at;
  }
}

// ─── Component ───────────────────────────────────────────────

interface SubstrateTaskStatusProps {
  task: SubstrateSwarmTask;
  className?: string;
}

export function SubstrateTaskStatus({
  task,
  className,
}: SubstrateTaskStatusProps) {
  const config = STATUS_CONFIG[task.status];
  const Icon = config.icon;
  const timestamp = getRelevantTimestamp(task);
  const errorText =
    task.status === "failed" ? (task.error ?? task.result) : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-1.5 rounded-lg border border-border/60 bg-card/50 px-2.5 py-2",
        className
      )}
    >
      {/* Header row: status badge + relative timestamp */}
      <div className="flex items-center justify-between gap-2">
        <Badge
          variant="outline"
          className={cn(
            "gap-1 px-2 py-0.5 text-[11px] font-medium",
            config.badgeClassName
          )}
        >
          <Icon className={cn("h-3 w-3", config.iconClassName)} />
          {config.label}
        </Badge>
        {timestamp && (
          <span className="shrink-0 text-[11px] text-muted-foreground/60">
            {config.timePrefix} {formatRelativeTime(timestamp)}
          </span>
        )}
      </div>

      {/* Current activity — shown only while running */}
      {task.status === "running" && task.current_activity && (
        <p className="truncate font-mono text-[11px] leading-tight text-blue-600/70 dark:text-blue-400/70">
          {task.current_activity}
        </p>
      )}

      {/* Error text — shown only when failed, max 2 lines */}
      {errorText && (
        <p className="line-clamp-2 text-[11px] leading-tight text-destructive">
          {errorText}
        </p>
      )}

      {/* PR link — shown whenever metadata contains a PR URL */}
      {task.metadata.pr_url && (
        <a
          href={task.metadata.pr_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-colors hover:text-primary/80"
        >
          <ExternalLink className="h-3 w-3" />
          View Pull Request
        </a>
      )}
    </div>
  );
}
