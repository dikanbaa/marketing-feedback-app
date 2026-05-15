import { describe, it, expect } from "vitest";
import {
  generateToken,
  parseToken,
  verifyChecksum,
  hashToken,
  getPrefix,
  getLast4,
} from "@/lib/mcp/tokens";

describe("generateToken", () => {
  it("produces tokens with the correct format for live env", () => {
    const t = generateToken("live");
    expect(t.fullToken).toMatch(
      /^pulse_pat_live_[0-9a-zA-Z]{32}_[0-9a-zA-Z]{4}$/,
    );
  });

  it("produces tokens with the correct format for test env", () => {
    const t = generateToken("test");
    expect(t.fullToken).toMatch(
      /^pulse_pat_test_[0-9a-zA-Z]{32}_[0-9a-zA-Z]{4}$/,
    );
  });

  it("returns prefix of exactly 16 chars matching the live segment", () => {
    const t = generateToken("live");
    expect(t.prefix.length).toBe(16);
    expect(t.prefix.startsWith("pulse_pat_live_")).toBe(true);
    expect(t.prefix).toBe(t.fullToken.slice(0, 16));
  });

  it("returns prefix of exactly 16 chars matching the test segment", () => {
    const t = generateToken("test");
    expect(t.prefix.length).toBe(16);
    expect(t.prefix.startsWith("pulse_pat_test_")).toBe(true);
  });

  it("returns SHA-256 hex hash (64 chars, lowercase hex)", () => {
    const t = generateToken("live");
    expect(t.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("returns checksum of exactly 4 base62 chars", () => {
    const t = generateToken("live");
    expect(t.checksum.length).toBe(4);
    expect(t.checksum).toMatch(/^[0-9a-zA-Z]{4}$/);
    expect(t.fullToken.endsWith(t.checksum)).toBe(true);
  });

  it("generates distinct tokens across calls (random source)", () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 25; i++) {
      tokens.add(generateToken("live").fullToken);
    }
    expect(tokens.size).toBe(25);
  });

  it("throws for invalid env values", () => {
    expect(() => generateToken("prod" as unknown as "live")).toThrow();
    expect(() => generateToken("" as unknown as "live")).toThrow();
  });
});

describe("parseToken", () => {
  it("round-trips a freshly generated live token", () => {
    const t = generateToken("live");
    const parsed = parseToken(t.fullToken);
    expect(parsed).not.toBeNull();
    expect(parsed!.env).toBe("live");
    expect(parsed!.checksum).toBe(t.checksum);
    expect(parsed!.random.length).toBe(32);
  });

  it("round-trips a freshly generated test token", () => {
    const t = generateToken("test");
    const parsed = parseToken(t.fullToken);
    expect(parsed).not.toBeNull();
    expect(parsed!.env).toBe("test");
    expect(parsed!.checksum).toBe(t.checksum);
    expect(parsed!.random.length).toBe(32);
  });

  describe("rejects malformed input", () => {
    it("empty string", () => {
      expect(parseToken("")).toBeNull();
    });

    it("wrong literal prefix (gh_pat_...)", () => {
      const t = generateToken("live");
      const bad = "gh" + t.fullToken.slice(5);
      expect(parseToken(bad)).toBeNull();
    });

    it("wrong literal segment (pulse_tok_...)", () => {
      const t = generateToken("live");
      const bad = t.fullToken.replace("pulse_pat_", "pulse_tok_");
      expect(parseToken(bad)).toBeNull();
    });

    it("unknown env (prod)", () => {
      const t = generateToken("live");
      const bad = t.fullToken.replace("_live_", "_prod_");
      expect(parseToken(bad)).toBeNull();
    });

    it("missing segments (only 4 parts)", () => {
      expect(parseToken("pulse_pat_live_abc123")).toBeNull();
    });

    it("too many segments (6 parts)", () => {
      const t = generateToken("live");
      expect(parseToken(t.fullToken + "_extra")).toBeNull();
    });

    it("random segment too short", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[3] = parts[3]!.slice(0, 31);
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("random segment too long", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[3] = parts[3]! + "a";
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("checksum segment too short", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[4] = parts[4]!.slice(0, 3);
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("checksum segment too long", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[4] = parts[4]! + "a";
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("non-base62 chars in random (hyphen)", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[3] = "-".repeat(32);
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("non-base62 chars in checksum (period)", () => {
      const t = generateToken("live");
      const parts = t.fullToken.split("_");
      parts[4] = "....";
      expect(parseToken(parts.join("_"))).toBeNull();
    });

    it("leading whitespace", () => {
      const t = generateToken("live");
      expect(parseToken(" " + t.fullToken)).toBeNull();
    });

    it("trailing whitespace", () => {
      const t = generateToken("live");
      expect(parseToken(t.fullToken + "\n")).toBeNull();
    });

    it("non-string input", () => {
      expect(parseToken(123 as unknown as string)).toBeNull();
      expect(parseToken(null as unknown as string)).toBeNull();
      expect(parseToken(undefined as unknown as string)).toBeNull();
    });
  });
});

describe("verifyChecksum", () => {
  it("returns true for a valid round-tripped token", () => {
    const t = generateToken("live");
    const parsed = parseToken(t.fullToken)!;
    expect(verifyChecksum(parsed)).toBe(true);
  });

  it("returns true for both live and test tokens", () => {
    for (const env of ["live", "test"] as const) {
      const t = generateToken(env);
      const parsed = parseToken(t.fullToken)!;
      expect(verifyChecksum(parsed)).toBe(true);
    }
  });

  it("returns false when checksum is mutated", () => {
    const t = generateToken("live");
    const parsed = parseToken(t.fullToken)!;
    const flippedFirst = parsed.checksum[0] === "a" ? "b" : "a";
    const tampered = {
      ...parsed,
      checksum: flippedFirst + parsed.checksum.slice(1),
    };
    expect(verifyChecksum(tampered)).toBe(false);
  });

  it("returns false when random is mutated (env+random pair invalidated)", () => {
    const t = generateToken("live");
    const parsed = parseToken(t.fullToken)!;
    const flippedFirst = parsed.random[0] === "a" ? "b" : "a";
    const tampered = {
      ...parsed,
      random: flippedFirst + parsed.random.slice(1),
    };
    expect(verifyChecksum(tampered)).toBe(false);
  });

  it("env isolation: a live token verified against test env fails", () => {
    const t = generateToken("live");
    const parsed = parseToken(t.fullToken)!;
    const swapped = { ...parsed, env: "test" as const };
    expect(verifyChecksum(swapped)).toBe(false);
  });

  it("env isolation: a test token verified against live env fails", () => {
    const t = generateToken("test");
    const parsed = parseToken(t.fullToken)!;
    const swapped = { ...parsed, env: "live" as const };
    expect(verifyChecksum(swapped)).toBe(false);
  });
});

describe("tamper test (full token modification)", () => {
  it("flipping the last char causes checksum mismatch or parse failure", () => {
    const t = generateToken("live");
    const last = t.fullToken.slice(-1);
    const replacement = last === "a" ? "b" : "a";
    const tampered = t.fullToken.slice(0, -1) + replacement;
    const parsed = parseToken(tampered);
    if (parsed === null) {
      expect(parsed).toBeNull();
    } else {
      expect(verifyChecksum(parsed)).toBe(false);
    }
  });

  it("flipping a char in the middle of the random segment fails verification", () => {
    const t = generateToken("test");
    const idx = 20;
    const original = t.fullToken[idx]!;
    const replacement = original === "x" ? "y" : "x";
    const tampered =
      t.fullToken.slice(0, idx) + replacement + t.fullToken.slice(idx + 1);
    const parsed = parseToken(tampered);
    if (parsed === null) {
      expect(parsed).toBeNull();
    } else {
      expect(verifyChecksum(parsed)).toBe(false);
    }
  });
});

describe("hashToken", () => {
  it("is deterministic — same input yields same output", () => {
    const t = generateToken("live");
    expect(hashToken(t.fullToken)).toBe(hashToken(t.fullToken));
  });

  it("matches the hash returned by generateToken", () => {
    const t = generateToken("live");
    expect(hashToken(t.fullToken)).toBe(t.hash);
  });

  it("returns a 64-char lowercase hex string", () => {
    const t = generateToken("live");
    expect(hashToken(t.fullToken)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("yields different hashes for different tokens", () => {
    const a = generateToken("live");
    const b = generateToken("live");
    expect(hashToken(a.fullToken)).not.toBe(hashToken(b.fullToken));
  });
});

describe("getPrefix", () => {
  it("returns exactly 16 chars", () => {
    const t = generateToken("live");
    expect(getPrefix(t.fullToken).length).toBe(16);
  });

  it("matches the prefix returned by generateToken", () => {
    const t = generateToken("live");
    expect(getPrefix(t.fullToken)).toBe(t.prefix);
  });
});

describe("getLast4", () => {
  it("returns exactly 4 chars", () => {
    const t = generateToken("live");
    expect(getLast4(t.fullToken).length).toBe(4);
  });

  it("matches the checksum (which is the last 4 chars)", () => {
    const t = generateToken("live");
    expect(getLast4(t.fullToken)).toBe(t.checksum);
  });
});
