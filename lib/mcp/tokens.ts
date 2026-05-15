/**
 * Personal Access Token (PAT) format, hash, and checksum utilities.
 *
 * Token shape: `pulse_pat_<env>_<32-char base62 random>_<4-char base62 checksum>`
 *
 * Design notes:
 * - Random source: `crypto.randomBytes(24)` (192 bits of entropy)
 * - Encoded to base62 ("0-9 a-z A-Z") and normalized to exactly 32 chars
 * - Checksum: first 4 base62 chars of `sha256(env + random)` — protects against
 *   user typos and accidental truncation; not a security guarantee
 * - Storage hash: SHA-256 hex digest of the full token (full token is high-entropy
 *   random, so SHA-256 is sufficient — Argon2 is unnecessary and adds cost)
 * - Prefix (first 16 chars: `pulse_pat_<env>_X`) is intended for indexed DB lookup;
 *   it is NOT secret and NOT the verification path
 *
 * Mirrors the timing-safe compare convention of `lib/api/validate-api-key.ts:36`.
 *
 * Pure: depends only on `node:crypto`, no I/O, no DB.
 */
import * as crypto from "node:crypto";

const BASE62_ALPHABET =
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BASE62_CHAR_REGEX = /^[0-9a-zA-Z]+$/;
const ENVS = ["live", "test"] as const;

const RANDOM_LENGTH = 32;
const CHECKSUM_LENGTH = 4;
const PREFIX_LENGTH = 16;
const RANDOM_BYTES = 24;

type Env = (typeof ENVS)[number];

export interface GeneratedToken {
  fullToken: string;
  prefix: string;
  hash: string;
  checksum: string;
}

export interface ParsedToken {
  env: Env;
  random: string;
  checksum: string;
}

function bytesToBase62(bytes: Buffer): string {
  const ZERO = BigInt(0);
  const EIGHT = BigInt(8);
  const SIXTY_TWO = BigInt(62);
  let n = ZERO;
  for (const b of bytes) {
    n = (n << EIGHT) | BigInt(b);
  }
  if (n === ZERO) {
    return BASE62_ALPHABET[0]!;
  }
  let out = "";
  while (n > ZERO) {
    const idx = Number(n % SIXTY_TWO);
    out = BASE62_ALPHABET[idx]! + out;
    n = n / SIXTY_TWO;
  }
  return out;
}

function generateRandomString(): string {
  const bytes = crypto.randomBytes(RANDOM_BYTES);
  const encoded = bytesToBase62(bytes);
  if (encoded.length >= RANDOM_LENGTH) {
    return encoded.slice(-RANDOM_LENGTH);
  }
  return encoded.padStart(RANDOM_LENGTH, BASE62_ALPHABET[0]!);
}

function computeChecksum(env: Env, random: string): string {
  const digest = crypto.createHash("sha256").update(env + random).digest();
  const encoded = bytesToBase62(digest);
  return encoded.slice(0, CHECKSUM_LENGTH).padEnd(
    CHECKSUM_LENGTH,
    BASE62_ALPHABET[0]!,
  );
}

/**
 * Mint a fresh PAT.
 *
 * @param env "live" or "test" — determines token environment segment.
 * @returns Full token (one-time reveal), prefix (for indexed lookup),
 *          SHA-256 hex hash (for at-rest storage), and standalone checksum.
 */
export function generateToken(env: Env): GeneratedToken {
  if (env !== "live" && env !== "test") {
    throw new Error("env must be 'live' or 'test'");
  }
  const random = generateRandomString();
  const checksum = computeChecksum(env, random);
  const fullToken = `pulse_pat_${env}_${random}_${checksum}`;
  return {
    fullToken,
    prefix: getPrefix(fullToken),
    hash: hashToken(fullToken),
    checksum,
  };
}

/**
 * Strict parse — returns null on any malformation.
 *
 * Rejects: wrong literal prefix, unknown env, wrong segment count, wrong
 * segment lengths, non-base62 chars, leading/trailing whitespace, empty input,
 * non-strings.
 */
export function parseToken(token: string): ParsedToken | null {
  if (typeof token !== "string") return null;
  if (token.length === 0) return null;
  if (token !== token.trim()) return null;

  const parts = token.split("_");
  if (parts.length !== 5) return null;

  const [literalPulse, literalPat, env, random, checksum] = parts as [
    string,
    string,
    string,
    string,
    string,
  ];

  if (literalPulse !== "pulse") return null;
  if (literalPat !== "pat") return null;
  if (env !== "live" && env !== "test") return null;
  if (random.length !== RANDOM_LENGTH) return null;
  if (checksum.length !== CHECKSUM_LENGTH) return null;
  if (!BASE62_CHAR_REGEX.test(random)) return null;
  if (!BASE62_CHAR_REGEX.test(checksum)) return null;

  return { env, random, checksum };
}

/**
 * Recompute the expected checksum for the parsed env+random and constant-time
 * compare against the supplied checksum. Returns false on any mismatch.
 *
 * Mirrors the constant-time compare convention from
 * `lib/api/validate-api-key.ts:36`.
 */
export function verifyChecksum(parsed: ParsedToken): boolean {
  const expected = computeChecksum(parsed.env, parsed.random);
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(parsed.checksum);
  if (expectedBuf.length !== providedBuf.length) return false;
  try {
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  } catch {
    return false;
  }
}

/** SHA-256 hex digest of the full token — at-rest storage hash. */
export function hashToken(fullToken: string): string {
  return crypto.createHash("sha256").update(fullToken).digest("hex");
}

/** First 16 chars — indexed for O(1) DB lookup. NOT secret. */
export function getPrefix(fullToken: string): string {
  return fullToken.slice(0, PREFIX_LENGTH);
}

/** Last 4 chars — diagnostic display only (e.g. "…1b2c"). */
export function getLast4(fullToken: string): string {
  return fullToken.slice(-CHECKSUM_LENGTH);
}
