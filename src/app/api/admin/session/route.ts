import { getRepository } from '@/server/db';
import { readPrivacy } from '@/server/telemetry';
import {
  ADMIN_COOKIE,
  ADMIN_COOKIE_MAX_AGE,
  ADMIN_HEADERS,
  adminToken,
  safeEqual,
  sessionValue,
} from '@/server/telemetry/admin';
import { isSameOrigin } from '../../events/schema';

/**
 * POST /api/admin/session (form: token) opens an admin session in an http-only cookie;
 * the same with `action=logout` ends it. 404 when ADMIN_TOKEN is unset.
 */

const WINDOW_MS = 15 * 60_000;
const ATTEMPTS = 10;

const notFound = () => new Response('Not found', { status: 404, headers: ADMIN_HEADERS });

function redirect(request: Request, query: string, cookie?: string): Response {
  const headers = new Headers(ADMIN_HEADERS);
  headers.set('location', new URL(`/admin${query}`, request.url).toString());
  if (cookie) headers.append('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
}

function cookie(value: string, maxAge: number): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${ADMIN_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export async function POST(request: Request) {
  const token = adminToken();
  if (!token) return notFound();
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403, headers: ADMIN_HEADERS });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return redirect(request, '?erreur=1');
  }
  if (form.get('action') === 'logout') return redirect(request, '', cookie('', 0));

  const { ipHmac } = readPrivacy(request);
  const limit = await getRepository().hit(`admin-login:${ipHmac ?? 'unknown'}`, WINDOW_MS, ATTEMPTS);
  if (!limit.ok) return redirect(request, '?erreur=trop');

  const given = form.get('token');
  if (typeof given !== 'string' || !safeEqual(given.trim(), token)) return redirect(request, '?erreur=1');
  return redirect(request, '', cookie(sessionValue(token), ADMIN_COOKIE_MAX_AGE));
}
