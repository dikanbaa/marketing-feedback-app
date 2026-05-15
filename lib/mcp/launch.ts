export const MCP_LAUNCH_DATE = new Date("2026-05-15T00:00:00Z");

export const MCP_NEW_BADGE_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export function isMcpNew(now: Date = new Date()): boolean {
  return now.getTime() - MCP_LAUNCH_DATE.getTime() < MCP_NEW_BADGE_DURATION_MS;
}
