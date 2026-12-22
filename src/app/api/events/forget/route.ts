import { getRepository } from '@/server/db';
import { readPrivacy } from '@/server/telemetry';
import { ForgetSchema, hitIpThenVisitor, isSameOrigin, readCappedBody } from '../schema';

/** POST /api/events/forget { visitorId }: erases everything stored for this anonymous visitor id. */

const WINDOW_MS = 60_000;
const LIMIT = 5;

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json(403, { error: 'Origine refusée.' });
  const body = await readCappedBody(request, 1024);
  if (body === null) return json(413, { error: 'Requête trop volumineuse.' });
  let parsed;
  try {
    parsed = ForgetSchema.safeParse(JSON.parse(body));
  } catch {
    return json(400, { error: 'Requête illisible.' });
  }
  if (!parsed.success) return json(400, { error: 'Identifiant invalide.' });

  const repo = getRepository();
  const { ipHmac } = readPrivacy(request);
  const limit = await hitIpThenVisitor(repo, 'forget', ipHmac, parsed.data.visitorId, { windowMs: WINDOW_MS, limit: LIMIT });
  if (!limit.ok) return json(429, { error: 'Réessayez dans une minute.' });
  try {
    const deleted = await repo.forgetVisitor(parsed.data.visitorId.toLowerCase());
    return json(200, { deleted });
  } catch {
    return json(503, { error: 'La base est indisponible. Réessayez plus tard.' });
  }
}
