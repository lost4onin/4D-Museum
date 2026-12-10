const HOST = /^[a-z0-9.-]+(:\d{1,5})?$/i;
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|[^.]+)(:\d+)?$/i;

/**
 * The public origin of the current request, from its forwarding headers, so the MCP URL shown on /mcp is right on a local
 * demo too. The host is only displayed, never trusted for anything else: a malformed one falls back to `fallback`.
 */
export function originFromHeaders(get: (name: string) => string | null | undefined, fallback: string): string {
  const raw = (get('x-forwarded-host') ?? get('host') ?? '').split(',')[0].trim();
  if (!raw || !HOST.test(raw)) return fallback;
  const forwarded = (get('x-forwarded-proto') ?? '').split(',')[0].trim().toLowerCase();
  let proto = LOCAL.test(raw) ? 'http' : 'https';
  if (forwarded === 'http' || forwarded === 'https') proto = forwarded;
  return `${proto}://${raw}`;
}
