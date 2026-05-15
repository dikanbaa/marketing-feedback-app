/**
 * In-memory sliding-window rate limiter primitive.
 *
 * ── Algorithm ─────────────────────────────────────────────────────────────
 * Cloudflare-style hybrid sliding window: each key maps to a chronologically
 * ordered ring of request timestamps. On `check()` we drop entries older than
 * `windowMs`, then count what remains. Naïve but correct, and our scale is
 * bounded (≤200 timestamps per key per minute) so the linear scan stays cheap.
 * Reference: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
 *
 * ── Bounded memory (LRU cap) ──────────────────────────────────────────────
 * Without a cap, an attacker can exhaust heap by sending one request from N
 * unique fake tokens. Default cap is 50_000 keys. The backing `Map` preserves
 * insertion order, so we delete + re-insert on access to keep MRU at the tail
 * and evict from the head when full.
 *
 * ── Intended limits (applied in T8 auth middleware / T24 route handler) ──
 *   - Per-token: 60/min sustained, 120/min burst → { limit: 120, windowMs: 60_000 }
 *   - Per-user:  200/min across all tokens       → { limit: 200, windowMs: 60_000 }
 *
 * ── Multi-instance migration: Redis swap-out ─────────────────────────────
 * This module is single-instance only (in-memory state). When Feedback Center moves to
 * multi-instance, swap in a Redis-backed limiter that satisfies the same
 * `RateLimiter` interface. Per-key check using a sorted set:
 *
 *   MULTI
 *     ZADD            <key> <now> <now>
 *     ZREMRANGEBYSCORE <key> 0 (now - windowMs)
 *     ZCARD           <key>
 *     EXPIRE          <key> ceil(windowMs / 1000)
 *   EXEC
 *
 * Translate ZCARD result + provisional ZADD into the same `RateLimitResult`.
 * `composeLimiters` and all call sites stay unchanged.
 * ─────────────────────────────────────────────────────────────────────────
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

export interface RateLimitOpts {
  limit: number;
  windowMs: number;
}

export interface RateLimiter {
  check(key: string, opts: RateLimitOpts): RateLimitResult;
}

const DEFAULT_MAX_KEYS = 50_000;

export function createInMemoryRateLimiter(
  options: { maxKeys?: number } = {},
): RateLimiter {
  const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS;
  // Map preserves insertion order: oldest at head, newest at tail.
  const store = new Map<string, number[]>();

  function touch(key: string, value: number[]): void {
    store.delete(key);
    store.set(key, value);
  }

  function evictIfNeeded(): void {
    while (store.size > maxKeys) {
      const oldest = store.keys().next().value as string | undefined;
      if (oldest === undefined) return;
      store.delete(oldest);
    }
  }

  return {
    check(key: string, opts: RateLimitOpts): RateLimitResult {
      const { limit, windowMs } = opts;
      const now = Date.now();
      const cutoff = now - windowMs;

      let timestamps = store.get(key);
      if (timestamps === undefined) {
        timestamps = [];
      } else {
        // Timestamps are in chronological order; drop expired prefix in place.
        let firstValid = 0;
        while (
          firstValid < timestamps.length &&
          timestamps[firstValid] <= cutoff
        ) {
          firstValid++;
        }
        if (firstValid > 0) {
          timestamps = timestamps.slice(firstValid);
        }
      }

      if (timestamps.length >= limit) {
        const oldest = timestamps[0];
        const resetMs = Math.max(0, oldest + windowMs - now);
        // Touch on denial too — don't punish heavily-rate-limited keys
        // by evicting them ahead of inactive keys.
        touch(key, timestamps);
        evictIfNeeded();
        return { allowed: false, remaining: 0, resetMs };
      }

      timestamps.push(now);
      touch(key, timestamps);
      evictIfNeeded();

      const remaining = limit - timestamps.length;
      const oldest = timestamps[0];
      const resetMs = Math.max(0, oldest + windowMs - now);
      return { allowed: true, remaining, resetMs };
    },
  };
}

export interface ComposeCheck {
  key: string;
  opts: RateLimitOpts;
}

/**
 * Compose multiple rate-limit checks against a single limiter.
 *
 * Semantics:
 *   - Stops at the first denial (subsequent checks are not evaluated).
 *   - On denial: { allowed: false, remaining: 0, resetMs: max(resetMs of all checks performed) }
 *   - On all-allowed: { allowed: true, remaining: min(remaining), resetMs: max(resetMs) }
 */
export function composeLimiters(
  ...checks: ComposeCheck[]
): (limiter: RateLimiter) => RateLimitResult {
  return (limiter: RateLimiter): RateLimitResult => {
    let minRemaining = Number.POSITIVE_INFINITY;
    let maxResetMs = 0;

    for (const c of checks) {
      const res = limiter.check(c.key, c.opts);
      if (res.resetMs > maxResetMs) maxResetMs = res.resetMs;
      if (!res.allowed) {
        return { allowed: false, remaining: 0, resetMs: maxResetMs };
      }
      if (res.remaining < minRemaining) minRemaining = res.remaining;
    }

    if (minRemaining === Number.POSITIVE_INFINITY) {
      // No checks supplied — degenerate but harmless.
      return { allowed: true, remaining: 0, resetMs: 0 };
    }
    return { allowed: true, remaining: minRemaining, resetMs: maxResetMs };
  };
}
