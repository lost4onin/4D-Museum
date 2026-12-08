import { jsonError } from '@/server/http';

/**
 * The checks every browser-facing POST runs before any work:
 * - `Content-Type: application/json` only (415). Cross-site pages can then only reach us through a CORS preflight,
 *   which fails because no CORS headers are ever sent ("simple requests" with text/plain are refused).
 * - No cross-origin browser calls (403): `Sec-Fetch-Site: cross-site|same-site` from an unknown origin, or an
 *   `Origin` that is not the site's. Requests without either header (curl, server-side clients) go on to the rate
 *   limits.
 * - A body cap (413), checked on `Content-Length` and again while reading the stream.
 * - JSON that parses (400).
 */

type Env = Record<string, string | undefined>;

export interface GuardOptions {
  maxBytes: number;
  env?: Env;
}

export type Guarded = { ok: true; body: unknown } | { ok: false; response: Response };

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** The origins allowed to call the API from a browser. */
export function allowedOrigins(request: Request, env: Env = process.env): Set<string> {
  const set = new Set<string>();
  try {
    set.add(new URL(request.url).origin);
  } catch {
    /* relative URL in odd runtimes */
  }
  const host = request.headers.get('host');
  if (host) {
    const proto = request.headers.get('x-forwarded-proto') ?? (LOCAL.test(`http://${host}`) ? 'http' : 'https');
    set.add(`${proto}://${host}`);
  }
  for (const name of ['SITE_URL', 'NEXT_PUBLIC_SITE_URL']) {
    const v = env[name];
    if (v) {
      try {
        set.add(new URL(v).origin);
      } catch {
        /* ignore a malformed setting */
      }
    }
  }
  for (const name of ['VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_URL', 'VERCEL_BRANCH_URL']) {
    if (env[name]) set.add(`https://${env[name]}`);
  }
  return set;
}

export function isAllowedOrigin(origin: string, request: Request, env: Env = process.env): boolean {
  if (env.NODE_ENV !== 'production' && LOCAL.test(origin)) return true;
  return allowedOrigins(request, env).has(origin);
}

/** The cross-origin rule alone (also used by routes that read the body themselves, like MCP). */
export function crossOriginRejected(request: Request, env: Env = process.env): boolean {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (origin && origin !== 'null') return !isAllowedOrigin(origin, request, env);
  if (origin === 'null') return true; // sandboxed iframes, data: pages
  return site === 'cross-site';
}

/** Reads a body up to `maxBytes`; null when it is bigger. */
export async function readCapped(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

export async function guardRequest(request: Request, { maxBytes, env = process.env }: GuardOptions): Promise<Guarded> {
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return { ok: false, response: jsonError('unsupported-media-type') };
  if (crossOriginRejected(request, env)) return { ok: false, response: jsonError('cross-origin') };
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, response: jsonError('too-large') };
  let text: string | null;
  try {
    text = await readCapped(request, maxBytes);
  } catch {
    return { ok: false, response: jsonError('unreadable') };
  }
  if (text === null) return { ok: false, response: jsonError('too-large') };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, response: jsonError('unreadable') };
  }
}
