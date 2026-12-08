import { createHash, createHmac, hkdfSync, randomBytes } from 'node:crypto';
import { utcDay } from '@/server/db/types';

/**
 * Privacy by design, server side: who a request comes from is reduced to a random visitor id
 * (made by the browser) and an IP HMAC whose key changes every day. Texts are scrubbed of
 * obvious personal data and dropped entirely when the visitor objects (opt-out or GPC).
 */

/** Headers the browser sends with API calls (see `telemetryHeaders()` in `src/lib/telemetry`). */
export const VISITOR_HEADER = 'x-visitor';
export const OPT_OUT_HEADER = 'x-musee-optout';

/** Longest text stored; the rest is cut. */
export const MAX_STORED_TEXT = 8000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isVisitorId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

type Env = Record<string, string | undefined>;

let processKey: Buffer | null = null;

/**
 * The base key for IP HMACs: derived by HKDF from `SESSION_SECRET`, else from `GROQ_API_KEY`
 * (one secret, separate purposes), else random per process (development).
 */
export function ipBaseKey(env: Env = process.env): Buffer {
  const secret = env.SESSION_SECRET || env.GROQ_API_KEY;
  if (secret) return Buffer.from(hkdfSync('sha256', secret, 'musee-2046', 'ip-hmac/v1', 32));
  processKey ??= randomBytes(32);
  return processKey;
}

/** Keeps the network part only: the whole IPv4 address, the /64 prefix of an IPv6 one. */
export function truncateIp(ip: string): string | null {
  const value = ip.trim().replace(/^\[|\]$/g, '').replace(/%.*$/, '');
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(value);
  if (mapped) return mapped[1];
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return value;
  if (!value.includes(':') || !/^[0-9a-f:]+$/i.test(value)) return null;
  const [head, tail = ''] = value.split('::');
  const left = head ? head.split(':') : [];
  const right = value.includes('::') && tail ? tail.split(':') : [];
  const fill = value.includes('::') ? Array(Math.max(0, 8 - left.length - right.length)).fill('0') : [];
  const groups = [...left, ...fill, ...right];
  if (groups.length !== 8) return null;
  return groups
    .slice(0, 4)
    .map((g) => Number.parseInt(g || '0', 16).toString(16))
    .join(':');
}

/** HMAC-SHA256 of the truncated IP under a key that rotates each UTC day; 32 hex characters. */
export function ipHmac(ip: string | null | undefined, now: number = Date.now(), env: Env = process.env): string | null {
  const network = ip ? truncateIp(ip) : null;
  if (!network) return null;
  const dayKey = createHmac('sha256', ipBaseKey(env)).update(`day:${utcDay(now)}`).digest();
  return createHmac('sha256', dayKey).update(network).digest('hex').slice(0, 32);
}

/** The caller's IP as Vercel reports it (`x-real-ip`, then the first `x-forwarded-for` hop). */
export function clientIp(headers: Headers): string | null {
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real;
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
}

export function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const PHONE_MIN_DIGITS = 9;

const SCRUBBERS: [RegExp, (match: string, group?: string) => string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, () => '[e-mail]'],
  [/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,4})?\b/g, () => '[IBAN]'],
  [/(https?:\/\/[^\s?#]+)\?[^\s#]*/gi, (_match, base) => `${base}?[…]`],
  // Runs of 9+ digits with separators are phone numbers; shorter ones (years, scores) stay.
  [
    /(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{1,4}\)?[\s.-]?){3,5}\d{2,4}/g,
    (match) => (match.replace(/\D/g, '').length >= PHONE_MIN_DIGITS ? '[téléphone]' : match),
  ],
];

/** Replaces e-mail addresses, IBANs, URL query strings and phone numbers, and cuts to `MAX_STORED_TEXT`. */
export function scrubText(text: string): string {
  let out = text.slice(0, MAX_STORED_TEXT * 2);
  for (const [pattern, replace] of SCRUBBERS) {
    out = out.replace(pattern, (match: string, group?: unknown) => replace(match, typeof group === 'string' ? group : undefined));
  }
  return out.slice(0, MAX_STORED_TEXT);
}

/** Who a request comes from, as far as storage is concerned. */
export interface RequestPrivacy {
  visitorId: string | null;
  /** Opt-out toggle or Global Privacy Control: store no text. */
  optedOut: boolean;
  gpc: boolean;
  ipHmac: string | null;
}

export function readPrivacy(request: Pick<Request, 'headers'>, now: number = Date.now()): RequestPrivacy {
  const { headers } = request;
  const gpc = headers.get('sec-gpc')?.trim() === '1';
  const visitor = headers.get(VISITOR_HEADER)?.trim();
  return {
    visitorId: isVisitorId(visitor) ? visitor.toLowerCase() : null,
    optedOut: gpc || headers.get(OPT_OUT_HEADER)?.trim() === '1',
    gpc,
    ipHmac: ipHmac(clientIp(headers), now),
  };
}

/** The text to store for this request: scrubbed, or null when the visitor objected. */
export function storableText(text: string, privacy: Pick<RequestPrivacy, 'optedOut'>): string | null {
  return privacy.optedOut ? null : scrubText(text);
}
