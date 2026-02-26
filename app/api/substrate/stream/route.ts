import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { describeSubstrateError } from "@/lib/substrate/errors";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // 1. Auth check — admin only
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Derive user_id from session (never from query params)
  const substrateUserId = session.user.email ?? session.user.id;

  // 3. Check env vars
  const substrateUrl = process.env.SUBSTRATE_URL;
  if (!substrateUrl) {
    console.error("[substrate] SUBSTRATE_URL not configured");
    return NextResponse.json(
      { error: "Substrate integration is not configured" },
      { status: 503 },
    );
  }

  // Strip '/backend' suffix if present
  const baseUrl = substrateUrl.replace(/\/backend\/?$/, "");
  const streamUrl = `${baseUrl}/api/swarm/stream?user_id=${encodeURIComponent(substrateUserId)}`;

  // 4. Connect to Substrate SSE with timeout + client abort handling
  const abortController = new AbortController();
  const timeoutMs = 30 * 60 * 1000; // 30 minutes

  // Abort on client disconnect
  request.signal.addEventListener("abort", () => abortController.abort());

  // Abort on timeout
  const timeout = setTimeout(() => abortController.abort(), timeoutMs);

  let substrateResponse: Response;
  try {
    substrateResponse = await fetch(streamUrl, {
      headers: {
        Accept: "text/event-stream",
        ...(process.env.SUBSTRATE_API_KEY && {
          "X-API-Key": process.env.SUBSTRATE_API_KEY,
        }),
      },
      signal: abortController.signal,
    });

    if (!substrateResponse.ok) {
      clearTimeout(timeout);
      const errorText = await substrateResponse.text().catch(() => "Unknown error");
      console.warn(
        `[substrate] stream connect failed\n  url: ${streamUrl}\n  status: ${substrateResponse.status}\n  body: ${errorText}`,
      );
      return NextResponse.json(
        { error: `Substrate stream error (${substrateResponse.status}): ${errorText}` },
        { status: substrateResponse.status >= 500 ? 502 : substrateResponse.status },
      );
    }

    if (!substrateResponse.body) {
      clearTimeout(timeout);
      return NextResponse.json(
        { error: "Substrate returned no stream body" },
        { status: 502 },
      );
    }
  } catch (err) {
    clearTimeout(timeout);
    const detail = describeSubstrateError("stream connect", streamUrl, err);
    console.error(detail.log);
    return NextResponse.json(
      { error: detail.client },
      { status: 502 },
    );
  }

  // 5. Proxy SSE events from Substrate to browser
  const upstreamBody = substrateResponse.body;
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstreamBody.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          controller.enqueue(value);
        }
        controller.close();
      } catch (err) {
        // Expected when client disconnects or timeout fires
        if (!(err instanceof DOMException && err.name === "AbortError")) {
          console.error("[substrate] stream relay error:", err);
        }
        controller.close();
      } finally {
        clearTimeout(timeout);
        reader.releaseLock();
      }
    },
    cancel() {
      clearTimeout(timeout);
      abortController.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
