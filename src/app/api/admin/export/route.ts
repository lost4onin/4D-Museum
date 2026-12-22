import { EXPORT_TABLES, type ExportTable, getRepository } from '@/server/db';
import { readPrivacy } from '@/server/telemetry';
import { ADMIN_HEADERS, adminGate, toCsv } from '@/server/telemetry/admin';

/**
 * GET /api/admin/export?table=detector_runs&format=csv|json&limit=1000
 * Admin only (header token or session cookie); 404 when ADMIN_TOKEN is unset.
 */

const MAX_LIMIT = 10_000;

export async function GET(request: Request) {
  const access = await adminGate(request, getRepository(), readPrivacy(request).ipHmac);
  if (access === 'disabled') return new Response('Not found', { status: 404, headers: ADMIN_HEADERS });
  if (access === 'limited') return Response.json({ error: 'too many attempts' }, { status: 429, headers: { ...ADMIN_HEADERS, 'retry-after': '900' } });
  if (access === 'denied') return Response.json({ error: 'unauthorized' }, { status: 401, headers: ADMIN_HEADERS });

  const url = new URL(request.url);
  const table = url.searchParams.get('table') ?? '';
  if (!(EXPORT_TABLES as readonly string[]).includes(table)) {
    return Response.json({ error: 'unknown table', tables: EXPORT_TABLES }, { status: 400, headers: ADMIN_HEADERS });
  }
  const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';
  const requested = Number(url.searchParams.get('limit') ?? 1000);
  const limit = Number.isFinite(requested) ? Math.min(MAX_LIMIT, Math.max(1, Math.floor(requested))) : 1000;

  let rows: Record<string, unknown>[];
  try {
    rows = await getRepository().exportRows(table as ExportTable, limit);
  } catch {
    return Response.json({ error: 'database unavailable' }, { status: 503, headers: ADMIN_HEADERS });
  }
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `musee-2046-${table}-${stamp}.${format}`;
  const headers = new Headers(ADMIN_HEADERS);
  headers.set('content-disposition', `attachment; filename="${filename}"`);
  if (format === 'csv') {
    headers.set('content-type', 'text/csv; charset=utf-8');
    return new Response(`\uFEFF${toCsv(rows)}`, { headers });
  }
  headers.set('content-type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(rows, null, 2), { headers });
}
