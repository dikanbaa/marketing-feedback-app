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
