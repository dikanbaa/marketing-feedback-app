"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type {
  SubstrateSwarmTask,
  SubstrateSwarmSSEEvent,
  SubstrateTasksResponse,
} from "@/lib/substrate/types";

type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

interface UseSubstrateStreamResult {
  tasks: Record<string, SubstrateSwarmTask>;
  connectionStatus: ConnectionStatus;
}

/**
 * React hook that connects to the SSE proxy and maintains real-time task state.
 * 
 * @param feedbackId - The feedback ID to filter tasks by (matches metadata.source_id)
 * @param enabled - Whether the stream should be active
 * @returns Object with tasks map and connection status
 */
export function useSubstrateStream(
  feedbackId: string,
  enabled: boolean
): UseSubstrateStreamResult {
  const [tasks, setTasks] = useState<Record<string, SubstrateSwarmTask>>({});

  // Use refs to avoid stale closures and synchronous setState in effects
  const connectionStatusRef = useRef<ConnectionStatus>("disconnected");
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("disconnected");

  // Use refs to avoid stale closures in event handlers
  const tasksRef = useRef(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const feedbackIdRef = useRef(feedbackId);
  useEffect(() => {
    feedbackIdRef.current = feedbackId;
  }, [feedbackId]);

  // Upsert task into the tasks map
  const upsertTask = useCallback((task: SubstrateSwarmTask) => {
    setTasks((prev) => ({
      ...prev,
      [task.id]: task,
    }));
  }, []);

  // Update specific fields of a task
  const updateTask = useCallback((taskId: string, updates: Partial<SubstrateSwarmTask>) => {
    setTasks((prev) => {
      const existing = prev[taskId];
      if (!existing) return prev;
      return {
        ...prev,
        [taskId]: { ...existing, ...updates },
      };
    });
  }, []);

  // Fetch full task detail from REST endpoint (for PR URL metadata)
  const fetchTaskDetail = useCallback(async (taskId: string) => {
    try {
      const res = await fetch(`/api/substrate/tasks/${feedbackIdRef.current}`);
      if (!res.ok) return;

      const data = (await res.json()) as SubstrateTasksResponse;
      const task = data.tasks.find((t) => t.id === taskId);
      if (task) {
        upsertTask(task);
      }
    } catch (e) {
      console.warn("[substrate-stream] Failed to fetch task detail:", e);
    }
  }, [upsertTask]);

  useEffect(() => {
    if (!enabled || !feedbackId) {
      // Update ref when disabled
      connectionStatusRef.current = "disconnected";
      return;
    }


    // Update ref immediately, state will be updated in callbacks
    connectionStatusRef.current = "connecting";
    const url = `/api/substrate/stream?feedbackId=${encodeURIComponent(feedbackId)}`;
    const es = new EventSource(url);

    // Connected event
    es.addEventListener("connected", () => {
      connectionStatusRef.current = "connected";
      setConnectionStatus("connected");
    });

    // Task snapshot - full task data
    es.addEventListener("task_snapshot", (event) => {
      try {
        const task = JSON.parse(event.data) as SubstrateSwarmTask;
        // Filter by source_id
        if (task.metadata.source_id === feedbackIdRef.current) {
          upsertTask(task);
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse task_snapshot:", e);
      }
    });

    // Task created - new task in pending state
    es.addEventListener("task_created", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (!data.task_id) return;

        // Create a minimal task entry
        const newTask: SubstrateSwarmTask = {
          id: data.task_id,
          task_key: data.task_key ?? null,
          goal: data.goal ?? "",
          status: "pending",
          model: data.model ?? null,
          result: null,
          error: null,
          tool_calls_count: 0,
          retry_count: 0,
          conversation_id: data.conversation_id ?? null,
          current_activity: null,
          task_mode: (data.task_mode as "agent" | "deep_research" | "code") ?? "agent",
          metadata: {
            source: "pulse",
            source_id: feedbackIdRef.current,
          },
          created_at: new Date().toISOString(),
          started_at: null,
          completed_at: null,
        };
        upsertTask(newTask);
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse task_created:", e);
      }
    });

    // Task started
    es.addEventListener("started", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            status: "running",
            started_at: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse started:", e);
      }
    });

    // Activity update
    es.addEventListener("activity", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            current_activity: data.activity ?? null,
          });
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse activity:", e);
      }
    });

    // Tool call (update tool_calls_count)
    es.addEventListener("tool_call", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          const existingTask = tasksRef.current[data.task_id];
          if (existingTask) {
            updateTask(data.task_id, {
              tool_calls_count: (existingTask.tool_calls_count ?? 0) + 1,
            });
          }
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse tool_call:", e);
      }
    });

    // Task completed
    es.addEventListener("completed", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            status: "completed",
            result: data.result ?? null,
            completed_at: new Date().toISOString(),
            current_activity: null,
          });

          // Fetch full task detail to get PR URL metadata
          fetchTaskDetail(data.task_id);
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to handle completed:", e);
      }
    });

    // Task failed
    es.addEventListener("failed", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            status: "failed",
            error: data.result ?? data.reason ?? null,
            completed_at: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse failed:", e);
      }
    });

    // Task cancelled
    es.addEventListener("cancelled", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            status: "cancelled",
            completed_at: new Date().toISOString(),
          });
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse cancelled:", e);
      }
    });

    // Task requeued
    es.addEventListener("requeued", (event) => {
      try {
        const data = JSON.parse(event.data) as SubstrateSwarmSSEEvent;
        if (data.task_id) {
          updateTask(data.task_id, {
            status: "pending",
            retry_count: data.retry_count ?? 0,
          });
        }
      } catch (e) {
        console.warn("[substrate-stream] Failed to parse requeued:", e);
      }
    });

    // Error handler
    es.onerror = () => {
      connectionStatusRef.current = "error";
      setConnectionStatus("error");
    };

    // Cleanup on unmount or when enabled changes
    return () => {
      es.close();
      connectionStatusRef.current = "disconnected";
      setConnectionStatus("disconnected");
    };
  }, [enabled, feedbackId, upsertTask, updateTask, fetchTaskDetail]);

  return { tasks, connectionStatus };
}
