// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, headerRules, securityHeaders } from './headers';

const byKey = (env: Record<string, string>) => Object.fromEntries(securityHeaders(env).map((h) => [h.key, h.value]));

describe('contentSecurityPolicy', () => {
  it('allows the site, WebGL blobs and inline styles, and refuses framing and plugins in production', () => {
    const csp = contentSecurityPolicy({ NODE_ENV: 'production' });
    for (const part of [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "worker-src 'self' blob:",
      "connect-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ]) {
      expect(csp).toContain(part);
    }
    expect(csp).not.toMatch(/unsafe-eval|vercel\.live|ws:/);
  });

  it('adds eval and hot-reload sockets in development, and the toolbar on Vercel previews', () => {
    expect(contentSecurityPolicy({ NODE_ENV: 'development' })).toMatch(/'unsafe-eval'.*connect-src 'self' ws: wss:/);
    const preview = contentSecurityPolicy({ NODE_ENV: 'production', VERCEL_ENV: 'preview' });
    expect(preview).toContain('frame-src https://vercel.live');
    expect(preview).toContain("connect-src 'self' https://vercel.live");
  });
});

describe('CSP reporting', () => {
  it('points violations at the report endpoint, with both reporting mechanisms', () => {
    expect(contentSecurityPolicy({ NODE_ENV: 'production' })).toContain('report-uri /api/csp-report; report-to csp');
    expect(byKey({})['Reporting-Endpoints']).toBe('csp="/api/csp-report"');
  });
});

describe('securityHeaders', () => {
  it('ships the CSP report-only until CSP_ENFORCE=1', () => {
    expect(byKey({})['Content-Security-Policy-Report-Only']).toBeDefined();
    expect(byKey({ CSP_ENFORCE: '1' })['Content-Security-Policy']).toBeDefined();
    expect(byKey({ CSP_ENFORCE: '1' })['Content-Security-Policy-Report-Only']).toBeUndefined();
  });

  it('sets the fixed protections', () => {
    expect(byKey({})).toMatchObject({
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    });
    expect(byKey({})['Permissions-Policy']).toMatch(/camera=\(\), microphone=\(\), geolocation=\(\)/);
  });

  it('applies to every path and keeps API answers out of caches', () => {
    const rules = headerRules({});
    expect(rules[0].source).toBe('/:path*');
    expect(rules[1]).toEqual({ source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] });
  });
});
