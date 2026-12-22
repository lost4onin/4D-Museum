/**
 * The client's IP address, from headers only a trusted proxy can set.
 *
 * On Vercel (`VERCEL=1`), the edge overwrites `x-real-ip`, `x-vercel-forwarded-for` and `x-forwarded-for` with the
 * client's public IP and does not forward external values (Vercel docs, "Request headers"), so they can't be spoofed.
 * Elsewhere these headers are whatever the client sent: they are trusted only when `TRUST_PROXY_HEADERS=1` says a
 * proxy in front sets them; otherwise every client shares the key "unknown" (dev, `next start` alone).
 */

type Env = Record<string, string | undefined>;

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

function clean(value: string | null): string | null {
  const first = value?.split(',')[0]?.trim();
  if (!first) return null;
  let ip = first;
  if (first.startsWith('[')) {
    const end = first.indexOf(']');
    ip = first.slice(1, end > 0 ? end : undefined);
  } else if (first.split(':').length === 2) {
    ip = first.split(':')[0]; // IPv4 with a port
  }
  return isIPv4(ip) || expandIPv6(ip) ? ip.toLowerCase() : null;
}

export function isIPv4(ip: string): boolean {
  return IPV4.test(ip);
}

/** The eight 16-bit groups of an IPv6 address, or null if it isn't one. Handles `::` and an IPv4 tail. */
export function expandIPv6(ip: string): number[] | null {
  let s = ip.toLowerCase().split('%')[0];
  if (!s.includes(':')) return null;
  const lastColon = s.lastIndexOf(':');
  const v4 = s.slice(lastColon + 1);
  if (v4.includes('.')) {
    if (!isIPv4(v4)) return null;
    const [a, b, c, d] = v4.split('.').map(Number);
    const hi = ((a << 8) | b).toString(16);
    const lo = ((c << 8) | d).toString(16);
    s = s.slice(0, lastColon + 1) + hi + ':' + lo;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const parse = (part: string) => (part ? part.split(':') : []);
  const head = parse(halves[0]);
  const tail = halves.length === 2 ? parse(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  if (!groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

let warned = false;

/**
 * Says once, in production, that no trusted proxy header is configured: every client then shares the "unknown" bucket,
 * so one noisy client uses up the rate limits for all. This is the safe default (a spoofable `x-forwarded-for` would
 * let anyone dodge the limits), and it is why per-client bucketing from `User-Agent` + `Accept-Language` is NOT done:
 * both are chosen by the caller, so rotating them would hand an attacker a fresh bucket each time. Behind your own
 * reverse proxy, set `TRUST_PROXY_HEADERS=1` (the proxy must overwrite `x-forwarded-for`/`x-real-ip`).
 */
function warnUntrusted(env: Env): void {
  if (warned || env.NODE_ENV !== 'production') return;
  warned = true;
  console.warn('[security] no trusted client IP: set VERCEL=1 (automatic on Vercel) or TRUST_PROXY_HEADERS=1 behind a proxy; all clients share one rate-limit bucket.');
}

/** Tests only. */
export function resetUntrustedWarning(): void {
  warned = false;
}

/** The client IP, or "unknown" when no trusted header carries one. */
export function clientIp(request: Request, env: Env = process.env): string {
  const h = request.headers;
  if (env.VERCEL === '1') {
    return clean(h.get('x-real-ip')) ?? clean(h.get('x-vercel-forwarded-for')) ?? clean(h.get('x-forwarded-for')) ?? 'unknown';
  }
  if (env.TRUST_PROXY_HEADERS === '1') {
    return clean(h.get('x-real-ip')) ?? clean(h.get('x-forwarded-for')) ?? 'unknown';
  }
  warnUntrusted(env);
  return 'unknown';
}

/**
 * The rate-limit bucket for an IP: IPv4 as is; IPv6 cut to its /64 (one home or phone gets a whole /64 and can rotate
 * inside it freely); IPv4-mapped IPv6 back to IPv4.
 */
export function ipBucket(ip: string): string {
  if (isIPv4(ip)) return ip;
  const g = expandIPv6(ip);
  if (!g) return 'unknown';
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) {
    return `${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  }
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(':')}::/64`;
}

/** Shortcut: the bucketed client key for rate limits. */
export function clientKey(request: Request, env: Env = process.env): string {
  return ipBucket(clientIp(request, env));
}
