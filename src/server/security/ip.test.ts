// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { clientIp, clientKey, expandIPv6, ipBucket } from './ip';

const req = (headers: Record<string, string>) => new Request('http://localhost/api', { headers });
const vercel = { VERCEL: '1' };

describe('clientIp', () => {
  it('trusts x-real-ip on Vercel, then x-vercel-forwarded-for, then x-forwarded-for', () => {
    expect(clientIp(req({ 'x-real-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' }), vercel)).toBe('1.2.3.4');
    expect(clientIp(req({ 'x-vercel-forwarded-for': '5.6.7.8' }), vercel)).toBe('5.6.7.8');
    expect(clientIp(req({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }), vercel)).toBe('9.9.9.9');
    expect(clientIp(req({}), vercel)).toBe('unknown');
  });

  it('ignores spoofable headers off Vercel unless a proxy is declared', () => {
    expect(clientIp(req({ 'x-forwarded-for': '9.9.9.9' }), {})).toBe('unknown');
    expect(clientIp(req({ 'x-forwarded-for': '9.9.9.9' }), { TRUST_PROXY_HEADERS: '1' })).toBe('9.9.9.9');
    expect(clientIp(req({ 'x-real-ip': '2001:DB8::1' }), { TRUST_PROXY_HEADERS: '1' })).toBe('2001:db8::1');
  });

  it('rejects garbage and strips ports and brackets', () => {
    expect(clientIp(req({ 'x-real-ip': 'evil' }), vercel)).toBe('unknown');
    expect(clientIp(req({ 'x-real-ip': '999.1.1.1' }), vercel)).toBe('unknown');
    expect(clientIp(req({ 'x-real-ip': '1.2.3.4:5678' }), vercel)).toBe('1.2.3.4');
    expect(clientIp(req({ 'x-real-ip': '[2001:db8::1]:443' }), vercel)).toBe('2001:db8::1');
  });
});

describe('expandIPv6 and ipBucket', () => {
  it('expands compressed forms and an IPv4 tail', () => {
    expect(expandIPv6('2001:db8::1')).toEqual([0x2001, 0xdb8, 0, 0, 0, 0, 0, 1]);
    expect(expandIPv6('::')).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(expandIPv6('::ffff:1.2.3.4')).toEqual([0, 0, 0, 0, 0, 0xffff, 0x102, 0x304]);
    expect(expandIPv6('fe80::1%eth0')).toEqual([0xfe80, 0, 0, 0, 0, 0, 0, 1]);
  });

  it('rejects malformed IPv6', () => {
    for (const bad of ['1.2.3.4', '1::2::3', '1:2:3:4:5:6:7', '1:2:3:4:5:6:7:8:9', 'g::1', '::ffff:1.2.3.999', '1:2:3:4:5:6:7::8:9']) {
      expect(expandIPv6(bad)).toBeNull();
    }
  });

  it('buckets IPv6 by /64 and maps IPv4-mapped addresses back', () => {
    expect(ipBucket('2001:db8:a:b:1:2:3:4')).toBe('2001:db8:a:b::/64');
    expect(ipBucket('2001:db8:a:b:ffff::9')).toBe('2001:db8:a:b::/64');
    expect(ipBucket('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(ipBucket('8.8.8.8')).toBe('8.8.8.8');
    expect(ipBucket('unknown')).toBe('unknown');
  });

  it('gives a bucketed key from a request', () => {
    expect(clientKey(req({ 'x-real-ip': '2001:db8:1:2:3:4:5:6' }), vercel)).toBe('2001:db8:1:2::/64');
  });
});
