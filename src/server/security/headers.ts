/**
 * Security headers for every response, used by `next.config.ts`. Pure: no Next import, no path alias, so the config
 * file can load it directly.
 *
 * The CSP ships as `Content-Security-Policy-Report-Only` first (design amendment 10) and becomes enforcing with
 * `CSP_ENFORCE=1` once the preview shows no violations. It allows what the site needs and nothing more:
 * - scripts and styles from the site, inline ones too (Next's bootstrap and React/R3F inline styles; nonces would
 *   force every page to render dynamically), `'unsafe-eval'` in development only (React's dev tooling);
 * - images from the site, `data:` and `blob:` (three.js textures, canvas snapshots); fonts from the site (next/font
 *   self-hosts them); workers from the site and `blob:`; fetch and WebSocket to the site only (`ws:` in development
 *   for hot reload);
 * - on Vercel preview deployments only, the Vercel toolbar (vercel.live).
 * Framing is refused twice: `frame-ancestors 'none'` (ignored by browsers in report-only mode) and
 * `X-Frame-Options: DENY` (always enforced).
 */

type Env = Record<string, string | undefined>;

export interface HeaderEntry {
  key: string;
  value: string;
}

const VERCEL_LIVE = 'https://vercel.live';

export function contentSecurityPolicy(env: Env = process.env): string {
  const dev = env.NODE_ENV === 'development';
  const preview = env.VERCEL_ENV === 'preview';
  const toolbar = preview ? ' ' + VERCEL_LIVE : '';
  const previewSockets = preview ? ' ' + VERCEL_LIVE + ' wss://ws-us3.pusher.com' : '';
  const directives: Record<string, string> = {
    'default-src': "'self'",
    'script-src': `'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}${toolbar}`,
    'style-src': `'self' 'unsafe-inline'${toolbar}`,
    'img-src': `'self' data: blob:${toolbar}`,
    'font-src': `'self' data:${toolbar}`,
    'connect-src': `'self'${dev ? ' ws: wss:' : ''}${previewSockets}`,
    'worker-src': "'self' blob:",
    'media-src': "'self' blob:",
    'manifest-src': "'self'",
    'frame-src': preview ? VERCEL_LIVE : "'none'",
    'object-src': "'none'",
    'base-uri': "'self'",
    'form-action': "'self'",
    'frame-ancestors': "'none'",
  };
  return Object.entries(directives)
    .map(([k, v]) => `${k} ${v}`)
    .join('; ');
}

/** The headers for every path. */
export function securityHeaders(env: Env = process.env): HeaderEntry[] {
  const cspKey = env.CSP_ENFORCE === '1' ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only';
  return [
    { key: cspKey, value: contentSecurityPolicy(env) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  ];
}

/** The `headers()` rules for next.config: everything gets the security headers; API answers are never cached. */
export function headerRules(env: Env = process.env): { source: string; headers: HeaderEntry[] }[] {
  return [
    { source: '/:path*', headers: securityHeaders(env) },
    { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
  ];
}
