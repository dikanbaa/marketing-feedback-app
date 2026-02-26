"use client";

import * as React from "react";
import { useSession } from "next-auth/react";
import { ExternalLink, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSubstrateStream } from "@/hooks/use-substrate-stream";
import { SubstrateTaskStatus } from "./substrate-task-status";
import type {
  SubstrateLaunch,
  SubstrateSwarmTask,
  SubstrateTasksResponse,
} from "@/lib/substrate/types";

const EXPIRY_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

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

  // Temporary dev gate — remove when done testing
  const { data: session } = useSession();
  if (session?.user?.email !== "elliott.short@moodys.com") return null;
  const [launches, setLaunches] = React.useState<SubstrateLaunch[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [initialTasks, setInitialTasks] = React.useState<
    Record<string, SubstrateSwarmTask>
  >({});

  // Real-time task updates via SSE
  const { tasks: sseTasks, connectionStatus } = useSubstrateStream(
    feedbackId,
    true
  );

  // Merge SSE tasks with initial fetched tasks (SSE takes priority)
  const allTasks = React.useMemo(
    () => ({ ...initialTasks, ...sseTasks }),
    [initialTasks, sseTasks]
  );

  // Fetch launch history
  React.useEffect(() => {
    fetch(`/api/substrate/launches/${feedbackId}`)
      .then((res) => res.json())
      .then((data) => setLaunches(data.launches ?? []))
      .catch(() => {});
  }, [feedbackId]);

  // Fetch initial task status (one-time on mount)
  React.useEffect(() => {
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
  }, [feedbackId]);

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

  return (
    <div className="flex flex-col gap-1.5">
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
      {isStatusUnavailable && launches.length > 0 && (
        <p className="text-[11px] text-muted-foreground/50">
          Status unavailable
        </p>
      )}
      {launches.length > 0 && (
        <div className="flex flex-col gap-0.5">
          {launches.map((l) => {
            const task = tasksByLaunchId.get(l.id);
            const launchAge =
              Date.now() - new Date(l.launchedAt).getTime();
            const isExpired = !task && launchAge > EXPIRY_THRESHOLD_MS;

            return (
              <div key={l.id} className="flex flex-col gap-1">
                <a
                  href={l.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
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
      )}
    </div>
  );
}
