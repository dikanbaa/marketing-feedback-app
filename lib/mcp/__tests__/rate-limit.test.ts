import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { composeLimiters, createInMemoryRateLimiter } from "../rate-limit";

describe("createInMemoryRateLimiter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows under-limit calls and reports decreasing remaining", () => {
    const r = createInMemoryRateLimiter();
    const opts = { limit: 5, windowMs: 1000 };

    const r1 = r.check("k", opts);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(4);

    const r2 = r.check("k", opts);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(3);
  });

  it("denies once the limit is reached", () => {
    const r = createInMemoryRateLimiter();
    const opts = { limit: 3, windowMs: 1000 };

    for (let i = 0; i < 3; i++) {
      expect(r.check("k", opts).allowed).toBe(true);
    }
    const denied = r.check("k", opts);
    expect(denied.allowed).toBe(false);
    expect(denied.remaining).toBe(0);
    expect(denied.resetMs).toBeGreaterThan(0);
    expect(denied.resetMs).toBeLessThanOrEqual(1000);
  });

  it("resets after the window fully elapses", () => {
    const r = createInMemoryRateLimiter();
    const opts = { limit: 3, windowMs: 1000 };

    for (let i = 0; i < 3; i++) r.check("k", opts);
    expect(r.check("k", opts).allowed).toBe(false);

    vi.advanceTimersByTime(1001);

    const after = r.check("k", opts);
    expect(after.allowed).toBe(true);
    expect(after.remaining).toBe(2);
  });

  it("isolates state between keys", () => {
    const r = createInMemoryRateLimiter();
    const opts = { limit: 3, windowMs: 1000 };

    for (let i = 0; i < 3; i++) r.check("a", opts);
    expect(r.check("a", opts).allowed).toBe(false);
    expect(r.check("b", opts).allowed).toBe(true);
  });

  it("evicts oldest keys when maxKeys cap is exceeded", () => {
    const r = createInMemoryRateLimiter({ maxKeys: 100 });
    const opts = { limit: 5, windowMs: 60_000 };

    for (let i = 0; i < 200; i++) {
      r.check(`k${i}`, opts);
    }

    const evicted = r.check("k0", opts);
    expect(evicted.allowed).toBe(true);
    expect(evicted.remaining).toBe(4);

    const recent = r.check("k199", opts);
    expect(recent.allowed).toBe(true);
    expect(recent.remaining).toBe(3);
  });

  it("denies on the boundary timestamp (older-or-equal is dropped, equal is not yet free)", () => {
    const r = createInMemoryRateLimiter();
    const opts = { limit: 1, windowMs: 1000 };

    expect(r.check("k", opts).allowed).toBe(true);
    expect(r.check("k", opts).allowed).toBe(false);

    vi.advanceTimersByTime(1000);
    const atBoundary = r.check("k", opts);
    expect(atBoundary.allowed).toBe(true);
  });
});

describe("composeLimiters", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("allows when all component checks allow; remaining is the minimum", () => {
    const r = createInMemoryRateLimiter();
    const composed = composeLimiters(
      { key: "token", opts: { limit: 10, windowMs: 1000 } },
      { key: "user", opts: { limit: 4, windowMs: 1000 } },
    );

    const res = composed(r);
    expect(res.allowed).toBe(true);
    expect(res.remaining).toBe(3);
  });

  it("denies when any component denies", () => {
    const r = createInMemoryRateLimiter();
    for (let i = 0; i < 4; i++) {
      r.check("user", { limit: 4, windowMs: 1000 });
    }

    const composed = composeLimiters(
      { key: "token", opts: { limit: 10, windowMs: 1000 } },
      { key: "user", opts: { limit: 4, windowMs: 1000 } },
    );

    const res = composed(r);
    expect(res.allowed).toBe(false);
    expect(res.remaining).toBe(0);
    expect(res.resetMs).toBeGreaterThan(0);
  });

  it("returns the larger resetMs across all checks performed", () => {
    const r = createInMemoryRateLimiter();
    r.check("long", { limit: 1, windowMs: 5000 });

    const composed = composeLimiters(
      { key: "short", opts: { limit: 5, windowMs: 1000 } },
      { key: "long", opts: { limit: 1, windowMs: 5000 } },
    );

    const res = composed(r);
    expect(res.allowed).toBe(false);
    expect(res.resetMs).toBeGreaterThan(4000);
    expect(res.resetMs).toBeLessThanOrEqual(5000);
  });

  it("stops at the first denial without consulting later checks", () => {
    const r = createInMemoryRateLimiter();
    for (let i = 0; i < 2; i++) {
      r.check("first", { limit: 2, windowMs: 1000 });
    }
    const tracker = vi.fn(r.check.bind(r));
    const composed = composeLimiters(
      { key: "first", opts: { limit: 2, windowMs: 1000 } },
      { key: "second", opts: { limit: 10, windowMs: 1000 } },
    );
    const res = composed({ check: tracker });
    expect(res.allowed).toBe(false);
    expect(tracker).toHaveBeenCalledTimes(1);
    expect(tracker.mock.calls[0][0]).toBe("first");
  });
});
