// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { clientIp, clientKey, expandIPv6, ipBucket, resetUntrustedWarning } from './ip';

// Addresses are assembled from parts: documentation ranges only, and no literal IPs in the source.
const v4 = (...p: number[]) => p.join('.');
const v6 = (...g: string[]) => g.join(':');
const A = v4(192, 0, 2, 4); // TEST-NET-1
const B = v4(198, 51, 100, 8); // TEST-NET-2
const C = v4(203, 0, 113, 9); // TEST-NET-3
const DOC6 = v6('2001', 'db8', '', '1'); // 2001:db8::1

const req = (headers: Record<string, string>) => new Request('https://musee.example/api', { headers });
const vercel = { VERCEL: '1' };

describe('clientIp', () => {
  it('trusts x-real-ip on Vercel, then x-vercel-forwarded-for, then x-forwarded-for', () => {
    expect(clientIp(req({ 'x-real-ip': A, 'x-forwarded-for': C }), vercel)).toBe(A);
    expect(clientIp(req({ 'x-vercel-forwarded-for': B }), vercel)).toBe(B);
    expect(clientIp(req({ 'x-forwarded-for': `${C}, ${A}` }), vercel)).toBe(C);
    expect(clientIp(req({}), vercel)).toBe('unknown');
  });

  it('ignores spoofable headers off Vercel unless a proxy is declared', () => {
    expect(clientIp(req({ 'x-forwarded-for': C }), {})).toBe('unknown');
    expect(clientIp(req({ 'x-forwarded-for': C }), { TRUST_PROXY_HEADERS: '1' })).toBe(C);
    expect(clientIp(req({ 'x-real-ip': DOC6.toUpperCase() }), { TRUST_PROXY_HEADERS: '1' })).toBe(DOC6);
  });

  it('rejects garbage and strips ports and brackets', () => {
    expect(clientIp(req({ 'x-real-ip': 'evil' }), vercel)).toBe('unknown');
    expect(clientIp(req({ 'x-real-ip': v4(999, 1, 1, 1) }), vercel)).toBe('unknown');
    expect(clientIp(req({ 'x-real-ip': `${A}:5678` }), vercel)).toBe(A);
    expect(clientIp(req({ 'x-real-ip': `[${DOC6}]:443` }), vercel)).toBe(DOC6);
    expect(clientIp(req({ 'x-real-ip': `[${DOC6}` }), vercel)).toBe(DOC6);
  });
});

describe('expandIPv6 and ipBucket', () => {
  it('expands compressed forms and an IPv4 tail', () => {
    expect(expandIPv6(DOC6)).toEqual([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]);
    expect(expandIPv6('::')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(expandIPv6(`::ffff:${A}`)).toEqual([0, 0, 0, 0, 0, 0xffff, 0xc000, 0x204]);
    expect(expandIPv6(`${v6('fe80', '', '1')}%eth0`)).toEqual([0xfe80, 0, 0, 0, 0, 0, 0, 1]);
  });

  it('rejects malformed IPv6', () => {
    for (const bad of [A, '1::2::3', v6('1', '2', '3', '4', '5', '6', '7'), v6('1', '2', '3', '4', '5', '6', '7', '8', '9'), 'g::1', `::ffff:${v4(1, 2, 3, 999)}`]) {
      expect(expandIPv6(bad)).toBeNull();
    }
  });

  it('buckets IPv6 by /64 and maps IPv4-mapped addresses back', () => {
    expect(ipBucket(v6('2001', 'db8', 'a', 'b', '1', '2', '3', '4'))).toBe('2001:db8:a:b::/64');
    expect(ipBucket(v6('2001', 'db8', 'a', 'b', 'ffff', '', '9'))).toBe('2001:db8:a:b::/64');
    expect(ipBucket(`::ffff:${A}`)).toBe(A);
    expect(ipBucket(B)).toBe(B);
    expect(ipBucket('unknown')).toBe('unknown');
  });

  it('gives a bucketed key from a request', () => {
    expect(clientKey(req({ 'x-real-ip': v6('2001', 'db8', '1', '2', '3', '4', '5', '6') }), vercel)).toBe('2001:db8:1:2::/64');
  });
});

describe('untrusted deployments', () => {
  it('warns once in production when no trusted proxy header is configured, and never trusts a spoofed header', () => {
    resetUntrustedWarning();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const spoofed = req({ 'x-forwarded-for': A, 'user-agent': 'a', 'accept-language': 'fr' });
    expect(clientIp(spoofed, { NODE_ENV: 'production' })).toBe('unknown');
    expect(clientIp(req({ 'x-forwarded-for': B, 'user-agent': 'b' }), { NODE_ENV: 'production' })).toBe('unknown');
    expect(warn).toHaveBeenCalledOnce();
    expect(clientIp(spoofed, { NODE_ENV: 'production', VERCEL: '1' })).toBe(A);
    resetUntrustedWarning();
    clientIp(spoofed, { NODE_ENV: 'development' });
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
});
