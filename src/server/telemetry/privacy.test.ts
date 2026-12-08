// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ipHmac, isVisitorId, MAX_STORED_TEXT, readPrivacy, scrubPhones, scrubText, sha256, storableText } from './privacy';

const ENV = { SESSION_SECRET: 'a-long-enough-test-secret' };
const DAY = Date.UTC(2026, 11, 8, 10);
const V = '11111111-1111-4111-8111-111111111111';

describe('ipHmac', () => {
  it('is stable within a day, changes the next day, and never contains the IP', () => {
    const a = ipHmac('203.0.113.7', DAY, ENV);
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(ipHmac('203.0.113.7', DAY + 3_600_000, ENV)).toBe(a);
    expect(ipHmac('203.0.113.7', DAY + 86_400_000, ENV)).not.toBe(a);
    expect(ipHmac('203.0.113.8', DAY, ENV)).not.toBe(a);
    expect(a).not.toContain('203');
  });

  it('groups an IPv6 /64 and maps IPv4-in-IPv6', () => {
    expect(ipHmac('2001:db8:1:2:aaaa::1', DAY, ENV)).toBe(ipHmac('2001:db8:1:2:bbbb::9', DAY, ENV));
    const v4 = '203.0.113.7';
    expect(ipHmac(`::ffff:${v4}`, DAY, ENV)).toBe(ipHmac(v4, DAY, ENV));
  });

  it('is null without a usable IP', () => {
    expect(ipHmac(null, DAY, ENV)).toBeNull();
    expect(ipHmac('unknown', DAY, ENV)).toBeNull();
    expect(ipHmac('not an ip', DAY, ENV)).toBeNull();
  });
});

describe('scrubText', () => {
  it('replaces e-mails, IBANs, URL queries and phone numbers but keeps years and scores', () => {
    const out = scrubText(
      'Écris à jean.dupont@example.fr ou au 06 12 34 56 78, IBAN FR76 3000 6000 0112 3456 7890 189, voir https://ex.fr/a?token=1 en 2026 avec 87 %.',
    );
    expect(out).toContain('[e-mail]');
    expect(out).toContain('[téléphone]');
    expect(out).toContain('[IBAN]');
    expect(out).toContain('https://ex.fr/a?[…]');
    expect(out).toContain('2026');
    expect(out).toContain('87 %');
    expect(out).not.toMatch(/dupont|token|0112/);
  });

  it('cuts long texts', () => {
    expect(scrubText('a'.repeat(MAX_STORED_TEXT + 50))).toHaveLength(MAX_STORED_TEXT);
  });
});

describe('readPrivacy', () => {
  const request = (headers: Record<string, string>) => new Request('https://musee.test/api/x', { headers });

  it('reads the visitor id, the opt-out and GPC', () => {
    const env = { ...ENV, VERCEL: '1' };
    const p = readPrivacy(request({ 'x-visitor': V.toUpperCase(), 'x-real-ip': '198.51.100.4' }), DAY, env);
    expect(p).toEqual({ visitorId: V, optedOut: false, gpc: false, ipHmac: ipHmac('198.51.100.4', DAY, env) });
    expect(readPrivacy(request({ 'sec-gpc': '1' }), DAY, env)).toMatchObject({ optedOut: true, gpc: true, visitorId: null });
    expect(readPrivacy(request({ 'x-musee-optout': '1', 'x-visitor': 'nope' }), DAY, env)).toMatchObject({
      optedOut: true,
      gpc: false,
      visitorId: null,
    });
  });

  it('does not trust forwarded headers off Vercel', () => {
    expect(readPrivacy(request({ 'x-real-ip': '198.51.100.4' }), DAY, ENV).ipHmac).toBeNull();
  });
});

describe('helpers', () => {
  it('validates visitor ids, hashes and decides what text to keep', () => {
    expect(isVisitorId(V)).toBe(true);
    expect(isVisitorId('x')).toBe(false);
    expect(isVisitorId(3)).toBe(false);
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(storableText('mail a@b.fr', { optedOut: false })).toBe('mail [e-mail]');
    expect(storableText('mail a@b.fr', { optedOut: true })).toBeNull();
  });
});

describe('scrubPhones', () => {
  it('replaces long digit runs and keeps short ones and the spacing', () => {
    expect(scrubPhones('Appelez le +33 (0)6 12 34 56 78 ce soir')).toBe('Appelez le [téléphone] ce soir');
    expect(scrubPhones('En 2026, 87 % et 12-34.')).toBe('En 2026, 87 % et 12-34.');
    expect(scrubPhones('a + b (c)')).toBe('a + b (c)');
    expect(scrubPhones('1'.repeat(50_000))).toHaveLength('[téléphone]'.length);
  });
});
