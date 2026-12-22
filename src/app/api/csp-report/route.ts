import { readCapped, clientKey, createLimiter } from '@/server/security';
import { MAX_REPORT_BYTES, tally, violatedDirectives } from '@/server/security/cspReport';

/**
 * POST /api/csp-report: where browsers send CSP violation reports (`report-uri` / `report-to`). Rate limited, size
 * capped, always answers 204, stores nothing and logs only a count per violated directive (never a URL or a sample).
 * A report is not authenticated by nature, so it can only add to a counter in this instance's log.
 */

export const maxDuration = 5;

const limiter = createLimiter({ name: 'csp-report', limit: 30, windowMs: 60_000 });
const TYPES = new Set(['application/csp-report', 'application/reports+json', 'application/json']);

const noContent = (status = 204, headers: Record<string, string> = {}) => new Response(null, { status, headers: { 'cache-control': 'no-store', ...headers } });

export async function POST(request: Request) {
  const limit = await limiter.check(clientKey(request));
  if (!limit.ok) return noContent(429, { 'retry-after': String(limit.retryAfterS) });
  const type = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!TYPES.has(type)) return noContent(415);
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_REPORT_BYTES) return noContent(413);
  let body: string | null;
  try {
    body = await readCapped(request, MAX_REPORT_BYTES);
  } catch {
    return noContent();
  }
  if (body === null) return noContent(413);
  try {
    const names = violatedDirectives(JSON.parse(body));
    if (names.length > 0) console.warn('[csp-report]', JSON.stringify(tally(names)));
  } catch {
    // an unreadable report is dropped
  }
  return noContent();
}
