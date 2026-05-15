import { describe, expect, it } from "vitest";
import {
  SCOPES,
  SCOPE_DESCRIPTIONS,
  TOOL_SCOPES,
  describeScopes,
  hasAllScopes,
  isValidScope,
  type Scope,
} from "@/lib/mcp/scopes";

const READ: Scope = "feedback:read";
const WRITE: Scope = "feedback:write";
const ADMIN: Scope = "feedback:admin";

const EXPECTED_TOOLS = [
  "feedback_center_search_feedback",
  "feedback_center_get_feedback",
  "feedback_center_list_platforms",
  "feedback_center_get_my_activity",
  "feedback_center_get_roadmap",
  "feedback_center_create_feedback",
  "feedback_center_vote",
  "feedback_center_unvote",
  "feedback_center_comment",
  "feedback_center_watch",
  "feedback_center_unwatch",
  "feedback_center_request_reopen",
  "feedback_center_update_status",
  "feedback_center_merge_duplicates",
];

describe("SCOPES catalog", () => {
  it("contains exactly the three v1 scopes in canonical order", () => {
    expect(SCOPES).toEqual([
      "feedback:read",
      "feedback:write",
      "feedback:admin",
    ]);
  });

  it("provides a description for every scope", () => {
    for (const s of SCOPES) {
      expect(SCOPE_DESCRIPTIONS[s]).toBeTruthy();
      expect(SCOPE_DESCRIPTIONS[s].length).toBeGreaterThan(10);
    }
  });

  it("admin description warns it is admin-only", () => {
    expect(SCOPE_DESCRIPTIONS["feedback:admin"]).toMatch(/admin/i);
  });
});

describe("isValidScope", () => {
  it("accepts every valid scope", () => {
    for (const s of SCOPES) {
      expect(isValidScope(s)).toBe(true);
    }
  });

  it.each([
    "",
    "feedback",
    "feedback:",
    "feedback:READ",
    "feedback:reader",
    "admin",
    "roadmap:write",
    "admin:billing",
    "feedback:read ",
    " feedback:read",
    "Feedback:Read",
  ])("rejects invalid scope %j", (s) => {
    expect(isValidScope(s)).toBe(false);
  });
});

describe("hasAllScopes — explicit, no implication", () => {
  it("returns true when nothing is required", () => {
    expect(hasAllScopes([], [])).toBe(true);
    expect(hasAllScopes([READ], [])).toBe(true);
  });

  it("returns false when granted is empty but something is required", () => {
    expect(hasAllScopes([], [READ])).toBe(false);
  });

  it("read alone does not satisfy write", () => {
    expect(hasAllScopes([READ], [WRITE])).toBe(false);
  });

  it("read+write satisfies write", () => {
    expect(hasAllScopes([READ, WRITE], [WRITE])).toBe(true);
  });

  it("admin does NOT imply read (security contract)", () => {
    expect(hasAllScopes([ADMIN], [READ])).toBe(false);
  });

  it("admin does NOT imply write (security contract)", () => {
    expect(hasAllScopes([ADMIN], [WRITE])).toBe(false);
  });

  it("write does not satisfy admin", () => {
    expect(hasAllScopes([WRITE], [ADMIN])).toBe(false);
  });

  it("all three granted satisfies all three required", () => {
    expect(hasAllScopes([READ, WRITE, ADMIN], [READ, WRITE, ADMIN])).toBe(
      true,
    );
  });

  it("granted superset satisfies required subset", () => {
    expect(hasAllScopes([READ, WRITE, ADMIN], [READ])).toBe(true);
    expect(hasAllScopes([READ, WRITE, ADMIN], [WRITE])).toBe(true);
    expect(hasAllScopes([READ, WRITE, ADMIN], [ADMIN])).toBe(true);
  });

  it("missing one of multiple required scopes fails", () => {
    expect(hasAllScopes([READ], [READ, WRITE])).toBe(false);
  });
});

describe("describeScopes formatting", () => {
  it.each([
    [[] as Scope[], "No access"],
    [[READ] as Scope[], "Read only"],
    [[READ, WRITE] as Scope[], "Read + Write"],
    [[READ, WRITE, ADMIN] as Scope[], "Read, Write, Admin"],
    [[WRITE] as Scope[], "Write only"],
    [[ADMIN] as Scope[], "Admin only"],
    [[READ, ADMIN] as Scope[], "Read + Admin"],
    [[WRITE, ADMIN] as Scope[], "Write + Admin"],
  ])("describeScopes(%j) → %s", (granted, expected) => {
    expect(describeScopes(granted)).toBe(expected);
  });

  it("is order-insensitive on input", () => {
    expect(describeScopes([WRITE, READ])).toBe("Read + Write");
    expect(describeScopes([ADMIN, READ, WRITE])).toBe("Read, Write, Admin");
  });
});

describe("TOOL_SCOPES coverage", () => {
  it("declares exactly the 14 expected tool names — no missing, no extra", () => {
    const actual = Object.keys(TOOL_SCOPES).sort();
    const expected = [...EXPECTED_TOOLS].sort();
    const missing = expected.filter((t) => !actual.includes(t));
    const extra = actual.filter((t) => !expected.includes(t));
    expect(missing).toEqual([]);
    expect(extra).toEqual([]);
  });

  it("every value is a valid SCOPES member", () => {
    for (const [tool, scope] of Object.entries(TOOL_SCOPES)) {
      expect(isValidScope(scope), `tool ${tool} → ${scope}`).toBe(true);
    }
  });

  it("counts: 5 read, 7 write, 2 admin", () => {
    const buckets: Record<Scope, number> = {
      "feedback:read": 0,
      "feedback:write": 0,
      "feedback:admin": 0,
    };
    for (const scope of Object.values(TOOL_SCOPES)) {
      buckets[scope] += 1;
    }
    expect(buckets["feedback:read"]).toBe(5);
    expect(buckets["feedback:write"]).toBe(7);
    expect(buckets["feedback:admin"]).toBe(2);
  });

  it("admin tools are exactly update_status and merge_duplicates", () => {
    const adminTools = Object.entries(TOOL_SCOPES)
      .filter(([, s]) => s === ADMIN)
      .map(([t]) => t)
      .sort();
    expect(adminTools).toEqual([
      "feedback_center_merge_duplicates",
      "feedback_center_update_status",
    ]);
  });
});
