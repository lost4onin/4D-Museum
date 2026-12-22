import { getRepository } from '@/server/db';
import { readPrivacy } from '@/server/telemetry';
import { ADMIN_HEADERS, adminGate } from '@/server/telemetry/admin';
import { isSameOrigin } from '../../events/schema';

/**
 * POST /api/admin/purge applies the retention rules now (texts > 90 days, IP HMACs > 7 days,
 * rows > 13 months). Admin only; usable from the admin form or by a scheduled job with the token
 * in a header. Answers JSON, or redirects back to /admin when posted from the form.
 */

export async function POST(request: Request) {
  const access = await adminGate(request, getRepository(), readPrivacy(request).ipHmac);
  if (access === 'disabled') return new Response('Not found', { status: 404, headers: ADMIN_HEADERS });
  if (access === 'limited') return Response.json({ error: 'too many attempts' }, { status: 429, headers: { ...ADMIN_HEADERS, 'retry-after': '900' } });
  if (access === 'denied') return Response.json({ error: 'unauthorized' }, { status: 401, headers: ADMIN_HEADERS });
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403, headers: ADMIN_HEADERS });

  const report = await getRepository().purge();
  const fromForm = (request.headers.get('content-type') ?? '').includes('form');
  if (!fromForm) return Response.json(report, { headers: ADMIN_HEADERS });
  const headers = new Headers(ADMIN_HEADERS);
  const query = `?purge=${report.texts}-${report.ipHashes}-${report.rows}`;
  headers.set('location', new URL(`/admin${query}`, request.url).toString());
  return new Response(null, { status: 303, headers });
}
