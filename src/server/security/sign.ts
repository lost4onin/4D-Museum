import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * HMAC-SHA256 signing of small JSON payloads with an expiry, for stateless server-issued tokens (guard turns, passes).
 *
 * Key (design amendment 5): `SESSION_SECRET` when set; otherwise derived from `GROQ_API_KEY` by HKDF (rotating the
 * Groq key ends open games, which is acceptable); otherwise a random key per process (dev: tokens die on restart).
 * Every token is bound to a `purpose`, so a token minted for one feature is useless for another.
 *
 * Format: `base64url(JSON {p, iat, exp, d}) . base64url(HMAC)`.
 */

type Env = Record<string, string | undefined>;

const MAX_TOKEN_LENGTH = 16_384;
let processKey: Buffer | null = null;

export function signingKey(env: Env = process.env): Buffer {
  const secret = env.SESSION_SECRET;
  if (secret && secret.length >= 16) {
    return Buffer.from(hkdfSync('sha256', secret, 'musee-2046', 'session-secret-v1', 32));
  }
  if (env.GROQ_API_KEY) {
    return Buffer.from(hkdfSync('sha256', env.GROQ_API_KEY, 'musee-2046', 'session-signing-v1', 32));
  }
  processKey ??= randomBytes(32);
  return processKey;
}

export interface SignOptions {
  /** Lifetime in seconds (default 1 h). */
  ttlS?: number;
  now?: number;
  key?: Buffer;
}

export type VerifyResult<T> =
  | { ok: true; data: T; iat: number; exp: number }
  | { ok: false; reason: 'malformed' | 'signature' | 'expired' | 'purpose' };

const b64 = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const mac = (key: Buffer, body: string) => createHmac('sha256', key).update(body).digest();

export function sign(purpose: string, payload: unknown, { ttlS = 3600, now = Date.now(), key = signingKey() }: SignOptions = {}): string {
  const iat = Math.floor(now / 1000);
  const body = b64(JSON.stringify({ p: purpose, iat, exp: iat + ttlS, d: payload }));
  const signature = b64(mac(key, purpose + '.' + body));
  return body + '.' + signature;
}

export function verify<T = unknown>(
  purpose: string,
  token: unknown,
  { now = Date.now(), key = signingKey() }: { now?: number; key?: Buffer } = {},
): VerifyResult<T> {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) return { ok: false, reason: 'malformed' };
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return { ok: false, reason: 'malformed' };
  const [body, sig] = parts;
  const expected = mac(key, purpose + '.' + body);
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return { ok: false, reason: 'signature' };
  let parsed: { p?: unknown; iat?: unknown; exp?: unknown; d?: unknown };
  try {
    parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'malformed' };
  }
  if (parsed.p !== purpose) return { ok: false, reason: 'purpose' };
  if (typeof parsed.iat !== 'number' || typeof parsed.exp !== 'number') return { ok: false, reason: 'malformed' };
  if (Math.floor(now / 1000) >= parsed.exp) return { ok: false, reason: 'expired' };
  return { ok: true, data: parsed.d as T, iat: parsed.iat, exp: parsed.exp };
}

/** A keyed hash (hex) for values that must not be stored raw, such as IPs; `purpose` separates uses (e.g. a day). */
export function keyedHash(purpose: string, value: string, key: Buffer = signingKey()): string {
  return createHmac('sha256', key).update(`${purpose}\u0000${value}`).digest('hex');
}
