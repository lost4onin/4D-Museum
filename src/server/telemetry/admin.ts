import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/**
 * The admin view's lock. Disabled (404) unless `ADMIN_TOKEN` is set. The token comes either in a
 * header (`Authorization: Bearer …` or `x-admin-token`) or once through a form, which then sets an
 * http-only cookie holding a keyed digest of the token (never the token itself).
 */

export const ADMIN_COOKIE = 'musee_admin';
export const ADMIN_COOKIE_MAX_AGE = 8 * 3600;

type Env = Record<string, string | undefined>;

export function adminToken(env: Env = process.env): string | null {
  const token = env.ADMIN_TOKEN?.trim();
  return token ? token : null;
}

/** Compares two strings in constant time (over their SHA-256 digests, so lengths don't leak). */
const COMPARE_KEY = randomBytes(32);

export function safeEqual(a: string, b: string): boolean {
  const da = createHmac('sha256', COMPARE_KEY).update(a).digest();
  const db = createHmac('sha256', COMPARE_KEY).update(b).digest();
  return timingSafeEqual(da, db);
}

const digestOf = (token: string, expires: number) => createHmac('sha256', token).update(`musee-2046/admin-session/v2:${expires}`).digest('base64url');

/**
 * The cookie value for a valid session: `<expiry>.<digest>`, the digest keyed by the token and covering the expiry. The
 * server refuses it once the expiry has passed (the cookie's `Max-Age` alone only asks the browser to forget it), and
 * changing the token ends every session.
 */
export function sessionValue(token: string, now: number = Date.now()): string {
  const expires = now + ADMIN_COOKIE_MAX_AGE * 1000;
  return `${expires.toString(36)}.${digestOf(token, expires)}`;
}

/** True for a cookie value this token signed whose expiry is still ahead. */
export function sessionValid(value: string, token: string, now: number = Date.now()): boolean {
  const [stamp, digest, ...extra] = value.split('.');
  if (!stamp || !digest || extra.length > 0 || !/^[0-9a-z]{1,12}$/.test(stamp)) return false;
  const expires = parseInt(stamp, 36);
  if (!Number.isFinite(expires) || expires <= now || expires - now > ADMIN_COOKIE_MAX_AGE * 1000) return false;
  return safeEqual(digest, digestOf(token, expires));
}

/** The anti-forgery token for one admin session: a keyed digest of the session cookie, put in the page's forms. */
export function csrfFor(token: string, sessionCookie: string): string {
  return createHmac('sha256', token).update(`musee-2046/admin-csrf/v1:${sessionCookie}`).digest('base64url');
}

/** True when `given` is the anti-forgery token of this session cookie. */
export function csrfValid(given: unknown, token: string, sessionCookie: string | null): boolean {
  return typeof given === 'string' && sessionCookie !== null && safeEqual(given, csrfFor(token, sessionCookie));
}

export function tokenFromHeaders(headers: Headers): string | null {
  const auth = headers.get('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim() || null;
  return headers.get('x-admin-token')?.trim() || null;
}

export function readCookie(headers: Headers, name: string): string | null {
  const raw = headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=') || null;
  }
  return null;
}

export type AdminAccess = 'disabled' | 'denied' | 'granted';

/** Whether a request may see the admin data: by header token, or by session cookie. */
export function adminAccess(
  input: { headers: Headers; cookie?: string | null },
  env: Env = process.env,
  now: number = Date.now(),
): AdminAccess {
  const token = adminToken(env);
  if (!token) return 'disabled';
  const given = tokenFromHeaders(input.headers);
  if (given && safeEqual(given, token)) return 'granted';
  const cookie = input.cookie === undefined ? readCookie(input.headers, ADMIN_COOKIE) : input.cookie;
  if (cookie && sessionValid(cookie, token, now)) return 'granted';
  return 'denied';
}

export const ADMIN_AUTH_WINDOW_MS = 15 * 60_000;
export const ADMIN_AUTH_ATTEMPTS = 20;

/**
 * `adminAccess` for the API routes, with a limit on token guesses: a request that carries a header token counts as an
 * attempt (per network, before the token is checked, so a lockout also stops the right guess), and past
 * `ADMIN_AUTH_ATTEMPTS` in 15 minutes it is refused with 'limited'. Cookie sessions are not counted.
 */
export async function adminGate(
  request: Request,
  repo: { hit(key: string, windowMs: number, limit: number): Promise<{ ok: boolean }> },
  ipHmac: string | null,
  env: Env = process.env,
): Promise<AdminAccess | 'limited'> {
  if (!adminToken(env)) return 'disabled';
  if (tokenFromHeaders(request.headers)) {
    const attempt = await repo.hit(`admin-auth:${ipHmac ?? 'unknown'}`, ADMIN_AUTH_WINDOW_MS, ADMIN_AUTH_ATTEMPTS);
    if (!attempt.ok) return 'limited';
  }
  return adminAccess({ headers: request.headers }, env);
}

/** Headers every admin response carries. */
export const ADMIN_HEADERS = {
  'x-robots-tag': 'noindex, nofollow',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
} as const;

/** One CSV cell: quoted, inner quotes doubled, and formula starters neutralised for spreadsheets. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return '';
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [columns.map(csvCell).join(','), ...rows.map((row) => columns.map((c) => csvCell(row[c])).join(','))];
  return `${lines.join('\r\n')}\r\n`;
}
