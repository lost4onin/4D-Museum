import { GUESTBOOK_STATUSES } from '@/modules/guestbook/entry';
import { getRepository } from '@/server/db';
import { ADMIN_COOKIE, ADMIN_HEADERS, adminAccess, adminToken, csrfValid, readCookie, tokenFromHeaders } from '@/server/telemetry/admin';
import { isSameOrigin } from '../../events/schema';

/**
 * POST /api/admin/livre-dor moderates one signature: `id` and `status` (`approved` or `rejected`, or `pending` to take
 * a decision back), as a form from /admin or as JSON. Admin only; answers 303 back to /admin for a form.
 */

async function readFields(request: Request): Promise<{ id: string; status: string; csrf: string } | null> {
  try {
    if ((request.headers.get('content-type') ?? '').includes('json')) {
      const body = (await request.json()) as { id?: unknown; status?: unknown; csrf?: unknown };
      return { id: String(body.id ?? ''), status: String(body.status ?? ''), csrf: String(body.csrf ?? '') };
    }
    const form = await request.formData();
    return { id: String(form.get('id') ?? ''), status: String(form.get('status') ?? ''), csrf: String(form.get('csrf') ?? '') };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const access = adminAccess({ headers: request.headers });
  if (access === 'disabled') return new Response('Not found', { status: 404, headers: ADMIN_HEADERS });
  if (access === 'denied') return Response.json({ error: 'unauthorized' }, { status: 401, headers: ADMIN_HEADERS });
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403, headers: ADMIN_HEADERS });

  const fields = await readFields(request);
  // A session cookie travels by itself, so it also needs the page's anti-forgery token; a header token does not.
  const token = adminToken();
  if (token && !tokenFromHeaders(request.headers) && !csrfValid(fields?.csrf, token, readCookie(request.headers, ADMIN_COOKIE))) {
    return new Response('Forbidden', { status: 403, headers: ADMIN_HEADERS });
  }
  const status = GUESTBOOK_STATUSES.find((s) => s === fields?.status);
  if (!fields || !fields.id || fields.id.length > 80 || !status) return Response.json({ error: 'invalid' }, { status: 400, headers: ADMIN_HEADERS });

  const found = await getRepository().setGuestbookStatus(fields.id, status);
  const fromForm = !(request.headers.get('content-type') ?? '').includes('json');
  if (!fromForm) return Response.json({ ok: found }, { status: found ? 200 : 404, headers: ADMIN_HEADERS });
  const headers = new Headers(ADMIN_HEADERS);
  headers.set('location', new URL(`/admin?livre=${found ? status : 'absent'}#livre-dor`, request.url).toString());
  return new Response(null, { status: 303, headers });
}
