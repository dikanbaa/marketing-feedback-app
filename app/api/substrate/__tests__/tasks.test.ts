import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock modules before importing the route handler
vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    substrateLaunch: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Must import mocks first, then the route
import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { GET } from "../tasks/[feedbackId]/route";

const mockGetSession = vi.mocked(getSession);
const mockFindMany = vi.mocked(prisma.substrateLaunch.findMany);
const mockUpdate = vi.mocked(prisma.substrateLaunch.update);

const MOCK_SESSION = {
  user: {
    id: "user-1",
    email: "test@example.com",
    role: "USER",
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

const MOCK_SUBSTRATE_TASKS_RESPONSE = {
  tasks: [
    {
      id: "task-1",
      task_key: "TASK-001",
      goal: "Fix the bug",
      status: "completed",
      model: "gpt-4",
      result: "Bug fixed successfully",
      error: null,
      tool_calls_count: 5,
      retry_count: 0,
      conversation_id: "conv-1",
      current_activity: null,
      task_mode: "agent" as const,
      metadata: {
        source: "pulse",
        source_id: "fb-123",
        pr_url: "https://github.com/org/repo/pull/1",
      },
      created_at: "2026-02-25T10:00:00Z",
      started_at: "2026-02-25T10:05:00Z",
      completed_at: "2026-02-25T10:30:00Z",
    },
  ],
};

const MOCK_LAUNCH = {
  id: "launch-1",
  feedbackId: "fb-123",
  redirectUrl: "https://substrate.example.com/session/abc",
  token: "tok-abc",
  launchedBy: "test@example.com",
  launchedAt: new Date("2026-02-25T10:00:00Z"),
  substrateUserId: "substrate-user-1",
  substrateTaskId: "task-1",
  taskStatus: "completed",
  taskPrUrl: "https://github.com/org/repo/pull/1",
  taskError: null,
  taskUpdatedAt: new Date("2026-02-25T10:30:00Z"),
};

function makeRequest() {
  return new Request("http://localhost/api/substrate/tasks/fb-123", {
    method: "GET",
  });
}

function makeParams(feedbackId: string) {
  return { params: Promise.resolve({ feedbackId }) };
}

describe("GET /api/substrate/tasks/:feedbackId", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.resetAllMocks();
    process.env.SUBSTRATE_URL = "https://substrate.example.com";
    process.env.SUBSTRATE_API_KEY = "test-api-key";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockGetSession.mockResolvedValue(null);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toBe("unauthorized");
  });

  it("returns empty task list when no launches exist", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([]);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.tasks).toEqual([]);
  });

  it("returns empty task list when launch has no substrateUserId", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([
      {
        ...MOCK_LAUNCH,
        substrateUserId: null,
      },
    ] as never);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.tasks).toEqual([]);
  });

  it("returns tasks when Substrate API is reachable", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_TASKS_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.tasks).toHaveLength(1);
    expect(json.tasks[0].id).toBe("task-1");
    expect(json.tasks[0].status).toBe("completed");
    expect(json.tasks[0].goal).toBe("Fix the bug");
  });

  it("calls Substrate API with correct URL and headers", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_TASKS_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    await GET(makeRequest(), makeParams("fb-123"));

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("https://substrate.example.com/api/swarm/tasks"),
      expect.objectContaining({
        method: "GET",
        headers: {
          "X-API-Key": "test-api-key",
        },
      })
    );

    // Verify URL contains correct query params
    const callUrl = mockFetch.mock.calls[0][0] as string;
    expect(callUrl).toContain("user_id=substrate-user-1");
    expect(callUrl).toContain("source=pulse");
    expect(callUrl).toContain("source_id=fb-123");
    expect(callUrl).toContain("include_completed=true");
  });

  it("updates database with task data from Substrate", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_TASKS_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    await GET(makeRequest(), makeParams("fb-123"));

    expect(mockUpdate).toHaveBeenCalledWith({
      where: { id: "launch-1" },
      data: {
        substrateTaskId: "task-1",
        taskStatus: "completed",
        taskPrUrl: "https://github.com/org/repo/pull/1",
        taskError: null,
        taskUpdatedAt: expect.any(Date),
      },
    });
  });

  it("returns 502 with cached data when Substrate API returns error", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response("Internal Server Error", { status: 500 })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.tasks).toHaveLength(1);
    expect(json.tasks[0].id).toBe("task-1");
    expect(json.tasks[0].status).toBe("completed");
  });

  it("returns 502 with cached data when fetch throws (network error)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);

    const mockFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.tasks).toHaveLength(1);
    expect(json.tasks[0].id).toBe("task-1");
  });

  it("returns cached data when env vars not configured", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([MOCK_LAUNCH] as never);
    delete process.env.SUBSTRATE_URL;
    delete process.env.SUBSTRATE_API_KEY;

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.tasks).toHaveLength(1);
    expect(json.tasks[0].id).toBe("task-1");
  });

  it("filters out launches without substrateTaskId when returning cached data", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([
      MOCK_LAUNCH,
      {
        ...MOCK_LAUNCH,
        id: "launch-2",
        substrateTaskId: null,
      },
    ] as never);

    const mockFetch = vi.fn().mockRejectedValue(new Error("Network error"));
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest(), makeParams("fb-123"));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.tasks).toHaveLength(1);
    expect(json.tasks[0].id).toBe("task-1");
  });

  it("queries database with correct feedbackId", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    mockFindMany.mockResolvedValue([]);

    await GET(makeRequest(), makeParams("fb-456"));

    expect(mockFindMany).toHaveBeenCalledWith({
      where: { feedbackId: "fb-456" },
      orderBy: { launchedAt: "desc" },
    });
  });
});
