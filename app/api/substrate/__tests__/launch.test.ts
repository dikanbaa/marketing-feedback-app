import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock modules before importing the route handler
vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    substrateLaunch: {
      create: vi.fn(),
    },
  },
}));

// Must import mocks first, then the route
import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { POST } from "../launch/route";

const mockGetSession = vi.mocked(getSession);
const mockCreate = vi.mocked(prisma.substrateLaunch.create);

const VALID_BODY = {
  feedbackId: "fb-123",
  repo: "org/repo",
  title: "Fix the bug",
  description: "Detailed description of the bug fix",
};

const MOCK_SESSION = {
  user: {
    id: "user-1",
    email: "test@example.com",
    role: "USER",
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

const MOCK_SUBSTRATE_RESPONSE = {
  token: "tok-abc",
  redirect_url: "https://substrate.example.com/session/abc",
  expires_at: "2026-03-01T00:00:00Z",
};

function makeRequest(body?: unknown) {
  return new Request("http://localhost/api/substrate/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("POST /api/substrate/launch", () => {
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

    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toBe("unauthorized");
  });

  it("returns 400 for invalid body", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const res = await POST(makeRequest({}));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe("invalid_body");
  });

  it("returns 400 for missing body", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    // Request with no parseable JSON body
    const req = new Request("http://localhost/api/substrate/launch", {
      method: "POST",
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.error).toBe("invalid_body");
  });

  it("returns 503 when env vars not configured", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);
    delete process.env.SUBSTRATE_URL;
    delete process.env.SUBSTRATE_API_KEY;

    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.error).toContain("not configured");
  });

  it("returns 502 when Substrate API returns 500", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response("Internal Server Error", { status: 500 })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error).toContain("Substrate launch error");
  });

  it("returns 502 when fetch throws (network error)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    vi.stubGlobal("fetch", mockFetch);

    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error).toBe("Failed to connect to Substrate: ECONNREFUSED");
  });

  it("returns success with redirectUrl and launchId", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    mockCreate.mockResolvedValue({
      id: "launch-1",
      feedbackId: "fb-123",
      redirectUrl: MOCK_SUBSTRATE_RESPONSE.redirect_url,
      token: MOCK_SUBSTRATE_RESPONSE.token,
      launchedBy: "test@example.com",
      launchedAt: new Date(),
    } as never);

    const res = await POST(makeRequest(VALID_BODY));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.redirectUrl).toBe(MOCK_SUBSTRATE_RESPONSE.redirect_url);
    expect(json.launchId).toBe("launch-1");
  });

  it("records launch in database with correct data", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    mockCreate.mockResolvedValue({
      id: "launch-1",
      feedbackId: "fb-123",
      redirectUrl: MOCK_SUBSTRATE_RESPONSE.redirect_url,
      token: MOCK_SUBSTRATE_RESPONSE.token,
      launchedBy: "test@example.com",
      launchedAt: new Date(),
    } as never);

    await POST(makeRequest(VALID_BODY));

    expect(mockCreate).toHaveBeenCalledWith({
      data: {
        feedbackId: "fb-123",
        redirectUrl: MOCK_SUBSTRATE_RESPONSE.redirect_url,
        token: MOCK_SUBSTRATE_RESPONSE.token,
        launchedBy: "test@example.com",
        substrateUserId: "test@example.com",
      },
    });
  });
  it("sends correct headers and body to Substrate API", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      Response.json(MOCK_SUBSTRATE_RESPONSE, { status: 200 })
    );
    vi.stubGlobal("fetch", mockFetch);

    mockCreate.mockResolvedValue({
      id: "launch-1",
      feedbackId: "fb-123",
      redirectUrl: MOCK_SUBSTRATE_RESPONSE.redirect_url,
      token: MOCK_SUBSTRATE_RESPONSE.token,
      launchedBy: "test@example.com",
      launchedAt: new Date(),
    } as never);

    await POST(makeRequest(VALID_BODY));

    expect(mockFetch).toHaveBeenCalledWith(
      "https://substrate.example.com/api/launch",
      expect.objectContaining({
        method: "POST",
        headers: {
          "X-API-Key": "test-api-key",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: "test@example.com",
          repo: "org/repo",
          title: "Fix the bug",
          description: "Detailed description of the bug fix",
          source: "pulse",
          source_id: "fb-123",
        }),
      })
    );
  });
});
