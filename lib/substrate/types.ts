import { z } from "zod";

// --- Zod Schemas (for validation) ---

export const substrateLaunchBodySchema = z.object({
  feedbackId: z.string().min(1),
  repo: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
});

// --- Request/Response Types ---

/** Request body sent from Pulse frontend to Pulse backend proxy */
export type SubstrateLaunchBody = z.infer<typeof substrateLaunchBodySchema>;

/** Request body sent from Pulse backend to Substrate API */
export interface SubstrateLaunchRequest {
  user_id: string;
  repo: string;
  title: string;
  description: string;
  source: "pulse";
  source_id?: string;
}

/** Response from Substrate API */
export interface SubstrateLaunchResponse {
  token: string;
  redirect_url: string;
  expires_at: string;
}

/** Response from Pulse backend proxy to frontend */
export interface LaunchResponse {
  redirectUrl: string;
  launchId: string;
}

/** A single launch record for display in the UI */
export interface SubstrateLaunch {
  id: string;
  feedbackId: string;
  redirectUrl: string;
  launchedBy: string;
  launchedAt: string;
}

/** Response from the launch history endpoint */
export interface LaunchHistoryResponse {
  launches: SubstrateLaunch[];
}

// ═══════════════════════════════════════════════════════════
// Swarm Task Types
// ═══════════════════════════════════════════════════════════

/** Task status in the swarm execution pipeline */
export type SubstrateTaskStatus = "pending" | "running" | "completed" | "failed" | "cancelled";

/** Metadata associated with a swarm task */
export interface SubstrateTaskMetadata extends Record<string, unknown> {
  source?: string;
  source_id?: string;
  repo?: string;
  pr_url?: string;
  pr_number?: number;
  branch?: string;
}

/** A swarm task from Substrate API */
export interface SubstrateSwarmTask {
  id: string;
  task_key: string | null;
  goal: string;
  status: SubstrateTaskStatus;
  model: string | null;
  result: string | null;
  error: string | null;
  tool_calls_count: number;
  retry_count: number;
  conversation_id: string | null;
  current_activity: string | null;
  task_mode: "agent" | "deep_research" | "code";
  metadata: SubstrateTaskMetadata;
  created_at: string | null;
  started_at: string | null;
  completed_at: string | null;
}

/** Server-Sent Event from Substrate task stream */
export interface SubstrateSwarmSSEEvent {
  event_type: string;
  task_id?: string;
  goal?: string;
  task_key?: string | null;
  name?: string;
  arguments?: Record<string, unknown>;
  elapsed_ms?: number;
  result?: string;
  reason?: string;
  retry_count?: number;
  status?: string;
  model?: string;
  conversation_id?: string;
  content?: string;
  activity?: string;
  citations?: Array<Record<string, unknown>>;
  task_mode?: string;
}

/** Response from task list endpoint */
export interface SubstrateTasksResponse {
  tasks: SubstrateSwarmTask[];
}

/** Launch with task status information */
export interface SubstrateLaunchWithStatus extends SubstrateLaunch {
  taskId?: string;
  taskStatus?: SubstrateTaskStatus;
  taskGoal?: string;
}
