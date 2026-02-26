/**
 * Node's `fetch` wraps the real error inside `err.cause`, so `err.message`
 * is just the useless "fetch failed". These helpers walk the cause chain
 * and produce logs / client messages that are actually useful.
 */

function collectCauseChain(err: unknown): string[] {
  const messages: string[] = [];
  let current: unknown = err;

  while (current instanceof Error) {
    messages.push(current.message);
    current = (current as Error & { cause?: unknown }).cause;
  }

  if (current !== undefined && !(current instanceof Error) && messages.length > 0) {
    messages.push(String(current));
  }

  return messages;
}

/**
 * Extract the deepest (most useful) error message from a fetch error.
 *
 * For typical Node fetch errors this returns things like:
 *   "connect ECONNREFUSED 127.0.0.1:3001"
 *   "getaddrinfo ENOTFOUND substrate.example.com"
 *   "CERT_HAS_EXPIRED"
 * instead of just "fetch failed".
 */
export function rootCause(err: unknown): string {
  const chain = collectCauseChain(err);
  return chain.length > 0 ? chain[chain.length - 1] : "Unknown error";
}

export interface SubstrateErrorDetail {
  /** Full chain for server-side logging (multi-line). */
  log: string;
  /** Root-cause message for the JSON error response. */
  client: string;
}

/**
 * Build structured error detail for a failed Substrate fetch.
 *
 * @param label - e.g. "launch" or "stream connect"
 * @param url   - The URL that was being fetched
 * @param err   - The caught error
 * @param extra - Additional context for the log (e.g. feedbackId)
 */
export function describeSubstrateError(
  label: string,
  url: string,
  err: unknown,
  extra?: Record<string, string>,
): SubstrateErrorDetail {
  const chain = collectCauseChain(err);
  const deepest = chain.length > 0 ? chain[chain.length - 1] : "Unknown error";

  const logParts = [
    `[substrate] ${label} failed`,
    `  url: ${url}`,
  ];

  if (chain.length > 1) {
    logParts.push(`  error: ${chain[0]}`);
    for (let i = 1; i < chain.length; i++) {
      logParts.push(`  ${"  ".repeat(i)}cause: ${chain[i]}`);
    }
  } else {
    logParts.push(`  error: ${chain[0] ?? "Unknown error"}`);
  }

  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      logParts.push(`  ${k}: ${v}`);
    }
  }

  const client = `Failed to connect to Substrate: ${deepest}`;

  return { log: logParts.join("\n"), client };
}
