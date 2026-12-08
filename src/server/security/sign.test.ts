// @vitest-environment node
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { keyedHash, sign, signingKey, verify } from './sign';

const key = Buffer.alloc(32, 7);
const IP = [192, 0, 2, 4].join('.');

describe('signingKey', () => {
  it('prefers SESSION_SECRET, then derives from GROQ_API_KEY, then a per-process random key', () => {
    const a = signingKey({ SESSION_SECRET: 'a-long-enough-secret', GROQ_API_KEY: 'gsk' });
    const b = signingKey({ GROQ_API_KEY: 'gsk' });
    expect(a).toHaveLength(32);
    expect(a.equals(b)).toBe(false);
    expect(signingKey({ GROQ_API_KEY: 'gsk' }).equals(b)).toBe(true);
    expect(signingKey({ SESSION_SECRET: 'short' }).equals(signingKey({}))).toBe(true);
    expect(signingKey({}).equals(b)).toBe(false);
  });
});

describe('sign / verify', () => {
  it('round-trips a payload within its lifetime', () => {
    const token = sign('guard', { n: 2, tactic: 'trap' }, { key, now: 1_000_000, ttlS: 60 });
    expect(verify('guard', token, { key, now: 1_030_000 })).toEqual({ ok: true, data: { n: 2, tactic: 'trap' }, iat: 1000, exp: 1060 });
  });

  it('rejects expired, tampered, foreign-purpose and malformed tokens', () => {
    const token = sign('guard', { n: 1 }, { key, now: 0, ttlS: 10 });
    expect(verify('guard', token, { key, now: 10_000 })).toEqual({ ok: false, reason: 'expired' });
    const [body, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ p: 'guard', iat: 0, exp: 99, d: { n: 8 } })).toString('base64url');
    expect(verify('guard', `${forged}.${sig}`, { key, now: 0 })).toEqual({ ok: false, reason: 'signature' });
    expect(verify('pass', token, { key, now: 0 })).toEqual({ ok: false, reason: 'signature' });
    expect(verify('guard', token, { key: Buffer.alloc(32, 1), now: 0 })).toEqual({ ok: false, reason: 'signature' });
    for (const bad of [42, '', 'abc', 'a.b.c', `${body}.`, 'x'.repeat(20_000)]) {
      expect(verify('guard', bad, { key, now: 0 }).ok).toBe(false);
    }
  });

  it('rejects a validly signed body that is not a token', () => {
    const mk = (raw: string) => {
      const b = Buffer.from(raw).toString('base64url');
      const sig = createHmac('sha256', key).update('guard.' + b).digest('base64url');
      return b + '.' + sig;
    };
    expect(verify('guard', mk('not json'), { key })).toEqual({ ok: false, reason: 'malformed' });
    expect(verify('guard', mk(JSON.stringify({ p: 'other', iat: 0, exp: 1 })), { key })).toEqual({ ok: false, reason: 'purpose' });
    expect(verify('guard', mk(JSON.stringify({ p: 'guard', iat: 'x', exp: 1 })), { key })).toEqual({ ok: false, reason: 'malformed' });
  });

  it('uses the default key and clock', () => {
    expect(verify('t', sign('t', 1))).toMatchObject({ ok: true, data: 1 });
  });
});

describe('keyedHash', () => {
  it('is stable per purpose and key, and differs across purposes', () => {
    expect(keyedHash('ip:2026-12-08', IP, key)).toBe(keyedHash('ip:2026-12-08', IP, key));
    expect(keyedHash('ip:2026-12-08', IP, key)).not.toBe(keyedHash('ip:2026-12-09', IP, key));
    expect(keyedHash('a', 'b', key)).toMatch(/^[0-9a-f]{64}$/);
  });
});
