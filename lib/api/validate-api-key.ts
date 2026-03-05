import crypto from "crypto";
import { NextResponse } from "next/server";

/**
 * Validates an API key from the request headers using timing-safe comparison.
 * Prevents timing attacks by using crypto.timingSafeEqual().
 *
 * @param request - The incoming request object
 * @returns true if the API key is valid, false otherwise
 */
export function validateApiKey(request: Request): boolean {
  const apiKey = process.env.SUBSTRATE_API_KEY;

  // If env var is not set, key is invalid (but don't expose this in the response)
  if (!apiKey) {
    return false;
  }

  const providedKey = request.headers.get("X-API-Key") || "";

  // If provided key is empty, it's invalid
  if (!providedKey) {
    return false;
  }

  // Convert both to buffers for timing-safe comparison
  const providedBuffer = Buffer.from(providedKey);
  const expectedBuffer = Buffer.from(apiKey);

  // If lengths differ, timingSafeEqual will throw, so check first
  if (providedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  try {
    return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

/**
 * Middleware helper that validates the API key and returns an error response if invalid.
 * Returns null if the key is valid (allowing the request to proceed).
 *
 * Handles three error cases:
 * - Missing SUBSTRATE_API_KEY env var → 503 Service Unavailable
 * - Missing or empty X-API-Key header → 401 Unauthorized
 * - Invalid key → 401 Unauthorized
 *
 * @param request - The incoming request object
 * @returns null if valid, or a NextResponse with error details if invalid
 */
export function requireApiKey(request: Request): NextResponse | null {
  const apiKey = process.env.SUBSTRATE_API_KEY;

  // Missing env var = service not configured
  if (!apiKey) {
    return NextResponse.json(
      { error: "External API not configured" },
      { status: 503 }
    );
  }

  const providedKey = request.headers.get("X-API-Key");

  // Missing or empty header
  if (!providedKey) {
    return NextResponse.json(
      { error: "API key required" },
      { status: 401 }
    );
  }

  // Validate the key
  if (!validateApiKey(request)) {
    return NextResponse.json(
      { error: "Invalid API key" },
      { status: 401 }
    );
  }

  // Key is valid, proceed
  return null;
}
