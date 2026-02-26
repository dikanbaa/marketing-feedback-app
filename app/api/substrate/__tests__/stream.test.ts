import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock modules before importing the route handler
vi.mock("@/lib/authz", () => ({
  getSession: vi.fn(),
}));

// Must import mocks first, then the route
import { getSession } from "@/lib/authz";
import { GET } from "../stream/route";

const mockGetSession = vi.mocked(getSession);

const MOCK_USER_SESSION = {
  user: {
    id: "user-1",
    email: "test@example.com",
    role: "USER",
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

const MOCK_ADMIN_SESSION = {
  user: {
    id: "admin-1",
    email: "admin@example.com",
    role: "ADMIN",
  },
  expires: new Date(Date.now() + 86400000).toISOString(),
};

function makeRequest() {
  return new Request("http://localhost/api/substrate/stream", {
    method: "GET",
  });
}

describe("GET /api/substrate/stream", () => {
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

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toBe("unauthorized");
  });

  it("returns 401 for non-admin user", async () => {
    mockGetSession.mockResolvedValue(MOCK_USER_SESSION as never);

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json.error).toBe("unauthorized");
  });

  it("returns 503 when SUBSTRATE_URL is not configured", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    delete process.env.SUBSTRATE_URL;

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.error).toContain("not configured");
  });

  it("returns 502 when Substrate fetch fails", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const mockFetch = vi.fn().mockRejectedValue(new Error("ECONNREFUSED"));
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error).toBe("Failed to connect to Substrate: ECONNREFUSED");
  });

  it("returns 502 when Substrate API returns 500", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response("Internal Server Error", { status: 500 })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error).toContain("Substrate stream error");
  });

  it("returns 502 when Substrate response has no body", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest());
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error).toBe("Substrate returned no stream body");
  });

  it("returns SSE stream with correct headers on success", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    // Create a mock ReadableStream for the SSE response
    const mockStream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("data: test\n\n"));
        controller.close();
      },
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(mockStream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    const res = await GET(makeRequest());

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");
    expect(res.headers.get("Cache-Control")).toBe("no-cache");
    expect(res.headers.get("Connection")).toBe("keep-alive");
    expect(res.headers.get("X-Accel-Buffering")).toBe("no");
  });

  it("derives user_id from session email, not query params", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const mockStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(mockStream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    await GET(makeRequest());

    // Verify the fetch URL includes the user_id from session
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("user_id=admin%40example.com"),
      expect.any(Object)
    );
  });

  it("sends correct headers to Substrate SSE endpoint", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);

    const mockStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(mockStream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    await GET(makeRequest());

    expect(mockFetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        headers: {
          Accept: "text/event-stream",
          "X-API-Key": "test-api-key",
        },
        signal: expect.any(AbortSignal),
      })
    );
  });

  it("strips /backend suffix from SUBSTRATE_URL", async () => {
    mockGetSession.mockResolvedValue(MOCK_ADMIN_SESSION as never);
    process.env.SUBSTRATE_URL = "https://substrate.example.com/backend";

    const mockStream = new ReadableStream({
      start(controller) {
        controller.close();
      },
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(mockStream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", mockFetch);

    await GET(makeRequest());

    // Should use base URL without /backend
    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining("https://substrate.example.com/api/swarm/stream"),
      expect.any(Object)
    );
  });
});
