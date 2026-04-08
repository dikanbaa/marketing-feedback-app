"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { ChevronDown, ExternalLink, Loader2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useSubstrateStream } from "@/hooks/use-substrate-stream";
import { SubstrateTaskStatus } from "./substrate-task-status";
import type {
  SubstrateLaunch,
  SubstrateSwarmTask,
  SubstrateTasksResponse,
} from "@/lib/substrate/types";

const EXPIRY_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

// ─── Inline status dot colors ───────────────────────────────

const STATUS_DOT: Record<string, string> = {
  pending: "bg-muted-foreground/60",
  running: "bg-task-running animate-pulse",
  completed: "bg-task-completed",
  failed: "bg-task-failed",
  cancelled: "bg-task-cancelled",
};

// ─── Component ──────────────────────────────────────────────

interface BuildWithSubstrateProps {
  feedbackId: string;
  repo: string;
  title: string;
  description: string;
}

export function BuildWithSubstrate({
  feedbackId,
  repo,
  title,
  description,
}: BuildWithSubstrateProps) {
  const [loading, setLoading] = React.useState(false);
  const [launches, setLaunches] = React.useState<SubstrateLaunch[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [initialTasks, setInitialTasks] = React.useState<
    Record<string, SubstrateSwarmTask>
  >({});

  // Temporary dev gate — remove when done testing
  const { data: session } = useSession();
  const enabled = session?.user?.email === "elliott.short@moodys.com";

  // Real-time task updates via SSE
  const { tasks: sseTasks, connectionStatus } = useSubstrateStream(
    feedbackId,
    enabled
  );

  // Merge SSE tasks with initial fetched tasks (SSE takes priority)
  const allTasks = React.useMemo(
    () => ({ ...initialTasks, ...sseTasks }),
    [initialTasks, sseTasks]
  );

  // Fetch launch history
  React.useEffect(() => {
    if (!enabled) return;
    fetch(`/api/substrate/launches/${feedbackId}`)
      .then((res) => res.json())
      .then((data) => setLaunches(data.launches ?? []))
      .catch(() => {});
  }, [feedbackId, enabled]);

  // Fetch initial task status (one-time on mount)
  React.useEffect(() => {
    if (!enabled) return;
    fetch(`/api/substrate/tasks/${feedbackId}`)
      .then((res) => {
        if (!res.ok) return null;
        return res.json() as Promise<SubstrateTasksResponse>;
      })
      .then((data) => {
        if (!data?.tasks) return;
        const taskMap: Record<string, SubstrateSwarmTask> = {};
        for (const task of data.tasks) {
          taskMap[task.id] = task;
        }
        setInitialTasks(taskMap);
      })
      .catch(() => {});
  }, [feedbackId, enabled]);

  // Map tasks to launches by chronological proximity
  // Each launch pairs with the first unclaimed task created after it
  const tasksByLaunchId = React.useMemo(() => {
    const taskList = Object.values(allTasks).sort((a, b) => {
      const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
      const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
      return aTime - bTime;
    });

    const sortedLaunches = [...launches].sort(
      (a, b) =>
        new Date(a.launchedAt).getTime() - new Date(b.launchedAt).getTime()
    );

    const claimed = new Set<string>();
    const result = new Map<string, SubstrateSwarmTask>();

    for (const launch of sortedLaunches) {
      const launchTime = new Date(launch.launchedAt).getTime();
      const matchingTask = taskList.find((t) => {
        if (claimed.has(t.id)) return false;
        const taskTime = t.created_at ? new Date(t.created_at).getTime() : 0;
        return taskTime >= launchTime;
      });
      if (matchingTask) {
        claimed.add(matchingTask.id);
        result.set(launch.id, matchingTask);
      }
    }

    return result;
  }, [allTasks, launches]);

  if (!enabled) return null;


  const handleLaunch = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/substrate/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feedbackId, repo, title, description }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Launch failed (${res.status})`);
      }
      const { redirectUrl, launchId } = await res.json();

      window.open(redirectUrl, "_blank");

      setLaunches((prev) => [
        {
          id: launchId,
          feedbackId,
          redirectUrl,
          launchedBy: "You",
          launchedAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to launch");
    } finally {
      setLoading(false);
    }
  };

  const isStatusUnavailable =
    connectionStatus === "error" || connectionStatus === "disconnected";

  // Derive the latest launch's task for the inline status indicator
  const latestLaunch = launches[0];
  const latestTask = latestLaunch
    ? tasksByLaunchId.get(latestLaunch.id)
    : undefined;

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="elegant"
        size="sm"
        onClick={handleLaunch}
        disabled={loading}
        className="gap-1.5"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <ExternalLink className="h-3.5 w-3.5" />
        )}
        {loading ? "Launching..." : "Build with Substrate"}
      </Button>

      {error && <p className="text-xs text-destructive">{error}</p>}

      {launches.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-card/50 px-2 py-1 text-xs text-muted-foreground shadow-sm transition-all hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                latestTask?.status === "running" && "border-task-running/30"
              )}
            >
              {latestTask && (
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    STATUS_DOT[latestTask.status] ?? "bg-muted-foreground/60"
                  )}
                />
              )}
              <span>
                {launches.length} run{launches.length !== 1 ? "s" : ""}
              </span>
              <ChevronDown className="h-3 w-3 opacity-50" />
            </button>
          </PopoverTrigger>

          <PopoverContent
            align="start"
            sideOffset={8}
            className="w-[300px] max-w-[calc(100vw-2rem)] rounded-xl border-border/70 bg-popover/95 p-0 shadow-2xl backdrop-blur"
          >
            {/* ── Header ── */}
            <div className="flex items-center justify-between border-b border-border/60 px-3 py-2.5">
              <span className="text-xs font-semibold">Substrate Runs</span>
              <Badge
                variant="outline"
                className="border-border/40 bg-muted/40 px-1.5 py-0 text-[10px] text-muted-foreground"
              >
                {launches.length}
              </Badge>
            </div>

            {isStatusUnavailable && (
              <div className="border-b border-border/60 px-3 py-1.5">
                <p className="text-[11px] text-muted-foreground/50">
                  Live status unavailable
                </p>
              </div>
            )}

            {/* ── Scrollable run list ── */}
            <div className="max-h-[280px] overflow-y-auto p-2">
              <div className="flex flex-col gap-2">
                {launches.map((l) => {
                  const task = tasksByLaunchId.get(l.id);
                  const launchAge =
                    Date.now() - new Date(l.launchedAt).getTime();
                  const isExpired = !task && launchAge > EXPIRY_THRESHOLD_MS;

                  return (
                    <div
                      key={l.id}
                      className="flex flex-col gap-1 rounded-lg border border-border/40 bg-card/30 px-2.5 py-2"
                    >
                      <a
                        href={l.redirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0 opacity-50" />
                        {new Date(l.launchedAt).toLocaleDateString()} by{" "}
                        {l.launchedBy}
                      </a>
                      {task && <SubstrateTaskStatus task={task} />}
                      {isExpired && (
                        <p className="text-[11px] text-muted-foreground/50">
                          Launch may have expired
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
