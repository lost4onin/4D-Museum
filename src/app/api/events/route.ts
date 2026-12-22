import { getRepository } from '@/server/db';
import { readPrivacy, recordEventBatch } from '@/server/telemetry';
import { EventBatchSchema, hitIpThenVisitor, isSameOrigin, readCappedBody } from './schema';

/**
 * POST /api/events: a batch of museum events from the browser (src/lib/telemetry).
 * Same-site (`Sec-Fetch-Site`/`Origin`), size-capped, validated, rate-limited by IP bucket then by visitor id; nothing is stored when the visitor
 * opted out or sends Global Privacy Control. Answers 204 either way.
 */

export const maxDuration = 10;

const WINDOW_MS = 60_000;
const LIMIT = 30;

const noContent = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
const fail = (status: number, error: string) => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, 'Origine refusée.');
  const body = await readCappedBody(request);
  if (body === null) return fail(413, 'Lot trop volumineux.');

  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return fail(400, 'Requête illisible.');
  }
  const parsed = EventBatchSchema.safeParse(json);
  if (!parsed.success) return fail(400, 'Lot invalide.');

  const privacy = readPrivacy(request);
  if (privacy.optedOut) return noContent();

  const batch = parsed.data;
  const limit = await hitIpThenVisitor(getRepository(), 'events', privacy.ipHmac, batch.visitorId, { windowMs: WINDOW_MS, limit: LIMIT });
  if (!limit.ok) {
    const retry = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return Response.json({ error: 'Trop d’événements.' }, { status: 429, headers: { 'retry-after': String(retry) } });
  }

  recordEventBatch(
    { ...privacy, visitorId: batch.visitorId.toLowerCase() },
    { locale: batch.locale, isMobile: batch.mobile },
    batch.events.map((event) => ({ type: event.type, at: event.at, path: event.path ?? null, data: event.data ?? null })),
  );
  return noContent();
}
