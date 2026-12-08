import { createHash } from 'node:crypto';
import { clientIp, ipBucket, keyedHash, signingKey } from '@/server/security';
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

/**
 * HMAC-SHA256 of the IP's network part (IPv4, or the IPv6 /64) under a key that changes each UTC day,
 * cut to 32 hex characters. The key comes from the security helpers (`SESSION_SECRET`, else HKDF of
 * `GROQ_API_KEY`, else random per process), with the day in the purpose, so yesterday's hashes can't be
 * linked to today's. Null when the IP is unknown.
 */
export function ipHmac(ip: string | null | undefined, now: number = Date.now(), env: Env = process.env): string | null {
  if (!ip || ip === 'unknown') return null;
  const network = ipBucket(ip);
  if (network === 'unknown') return null;
  return keyedHash(`ip-hmac/v1/${utcDay(now)}`, network, signingKey(env)).slice(0, 32);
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

export function readPrivacy(request: Request, now: number = Date.now(), env: Env = process.env): RequestPrivacy {
  const { headers } = request;
  const gpc = headers.get('sec-gpc')?.trim() === '1';
  const visitor = headers.get(VISITOR_HEADER)?.trim();
  return {
    visitorId: isVisitorId(visitor) ? visitor.toLowerCase() : null,
    optedOut: gpc || headers.get(OPT_OUT_HEADER)?.trim() === '1',
    gpc,
    ipHmac: ipHmac(clientIp(request, env), now, env),
  };
}

/** The text to store for this request: scrubbed, or null when the visitor objected. */
export function storableText(text: string, privacy: Pick<RequestPrivacy, 'optedOut'>): string | null {
  return privacy.optedOut ? null : scrubText(text);
}
