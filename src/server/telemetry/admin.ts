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

/** The cookie value for a valid session: bound to the token, so changing the token ends every session. */
export function sessionValue(token: string): string {
  return createHmac('sha256', token).update('musee-2046/admin-session/v1').digest('base64url');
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
): AdminAccess {
  const token = adminToken(env);
  if (!token) return 'disabled';
  const given = tokenFromHeaders(input.headers);
  if (given && safeEqual(given, token)) return 'granted';
  const cookie = input.cookie === undefined ? readCookie(input.headers, ADMIN_COOKIE) : input.cookie;
  if (cookie && safeEqual(cookie, sessionValue(token))) return 'granted';
  return 'denied';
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
