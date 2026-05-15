export const SCOPES = [
  "feedback:read",
  "feedback:write",
  "feedback:admin",
] as const;

export type Scope = (typeof SCOPES)[number];

export const SCOPE_DESCRIPTIONS: Record<Scope, string> = {
  "feedback:read":
    "Read feedback, votes, comments, platforms, your activity, and the public roadmap.",
  "feedback:write":
    "Vote, comment, create feedback, watch items, and request reopens.",
  "feedback:admin":
    "[Admin only] Update feedback status and merge duplicates. Only effective if your account is an Admin.",
};

export function isValidScope(s: string): s is Scope {
  return (SCOPES as readonly string[]).includes(s);
}

/**
 * Admin does NOT imply read/write — each required scope must be present in
 * `granted` directly. Security-critical contract enforced by tests.
 */
export function hasAllScopes(granted: Scope[], required: Scope[]): boolean {
  if (required.length === 0) return true;
  const grantedSet = new Set<Scope>(granted);
  for (const r of required) {
    if (!grantedSet.has(r)) return false;
  }
  return true;
}

export function describeScopes(granted: Scope[]): string {
  const set = new Set<Scope>(granted);
  const has = {
    read: set.has("feedback:read"),
    write: set.has("feedback:write"),
    admin: set.has("feedback:admin"),
  };

  if (!has.read && !has.write && !has.admin) return "No access";

  if (has.read && has.write && has.admin) return "Read, Write, Admin";
  if (has.read && has.write && !has.admin) return "Read + Write";
  if (has.read && !has.write && !has.admin) return "Read only";
  if (!has.read && has.write && !has.admin) return "Write only";
  if (!has.read && !has.write && has.admin) return "Admin only";
  if (has.read && !has.write && has.admin) return "Read + Admin";
  if (!has.read && has.write && has.admin) return "Write + Admin";

  return "No access";
}

export const TOOL_SCOPES: Record<string, Scope> = {
  feedback_center_search_feedback: "feedback:read",
  feedback_center_get_feedback: "feedback:read",
  feedback_center_list_platforms: "feedback:read",
  feedback_center_get_my_activity: "feedback:read",
  feedback_center_get_roadmap: "feedback:read",

  feedback_center_create_feedback: "feedback:write",
  feedback_center_vote: "feedback:write",
  feedback_center_unvote: "feedback:write",
  feedback_center_comment: "feedback:write",
  feedback_center_watch: "feedback:write",
  feedback_center_unwatch: "feedback:write",
  feedback_center_request_reopen: "feedback:write",

  feedback_center_update_status: "feedback:admin",
  feedback_center_merge_duplicates: "feedback:admin",
};
