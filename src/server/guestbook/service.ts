import { type EntryProblem, type GuestbookEntry, type GuestbookOrigin, type GuestbookVerdict, checkEntry } from '@/modules/guestbook/entry';
import { getRepository, type Repository } from '@/server/db';
import { counterStore, createLimiter, keyedHash } from '@/server/security';

/**
 * Signing the guestbook, for the website and for MCP: validate the text, apply the rate limits, store it as `pending`.
 * Only entries an admin approves ever appear on /livre-dor.
 */

const DAY_MS = 86_400_000;
/** A visitor (or an AI client) signs a few times a day at most; an IP is allowed a little more, for shared networks. */
export const perVisitor = createLimiter({ name: 'guestbook-visitor', limit: 3, windowMs: DAY_MS });
export const perIp = createLimiter({ name: 'guestbook-ip', limit: 6, windowMs: DAY_MS });
/**
 * Without a trusted proxy header (dev, `next start` alone) there is no per-network bucket: every client would share
 * one and six signatures would lock everybody out. The IP limit is then dropped, each visitor id keeps its own daily
 * limit, and this much higher site-wide ceiling stops a script that mints fresh ids. Visitor ids are client-chosen,
 * so the ceiling, not the id, is what holds under attack.
 */
export const untrustedCeiling = createLimiter({ name: 'guestbook-untrusted', limit: 300, windowMs: DAY_MS });
const NO_IP = 'unknown';

export interface SignInput {
  name: unknown;
  message: unknown;
  verdict: GuestbookVerdict;
  origin: GuestbookOrigin;
  /** `clientKey(request)`: the IP bucket. */
  ipKey: string;
  /** The browser's visitor id, or the MCP client's key. */
  who: string | null;
  /** The visitor objected to storage: the stored fingerprint then changes every day. */
  optedOut?: boolean;
}

/** Letters and digits only, lower case: « Belle  visite ! » and « belle visite » are the same message. */
const normalisedMessage = (message: string) => message.normalize('NFKC').toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, '');
const HOUR_MS = 3_600_000;
const DUPLICATE_TEXT = 'Ce message a déjà été envoyé : écrivez-en un autre.';
const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Counter keys for « this text was already signed »: by this visitor for a day, by anyone for an hour. Hashed, never raw. */
function duplicateKeys(input: SignInput, message: string): { mine: string; anyone: string } {
  const text = keyedHash('guestbook-text/v1', normalisedMessage(message)).slice(0, 24);
  const who = keyedHash('guestbook-dup-who/v1', input.who ?? input.ipKey).slice(0, 16);
  return { mine: `gb-dup:v:${who}:${text}`, anyone: `gb-dup:g:${text}` };
}

export type SignResult =
  | { ok: true; entry: GuestbookEntry }
  | { ok: false; reason: 'invalid'; problem: EntryProblem | 'duplicate'; text: string }
  | { ok: false; reason: 'rate-limited'; retryAfterS: number };

/** Text first (it costs nothing), then the limits, then the write. */
export async function signGuestbook(input: SignInput, repo: Repository = getRepository(), now = Date.now()): Promise<SignResult> {
  const checked = checkEntry(input);
  if (!checked.ok) return { ok: false, reason: 'invalid', problem: checked.problem, text: checked.text };

  const dup = duplicateKeys(input, checked.value.message);
  const store = counterStore();
  if ((await store.get(dup.mine, now)) > 0 || (await store.get(dup.anyone, now)) > 0) return { ok: false, reason: 'invalid', problem: 'duplicate', text: DUPLICATE_TEXT };

  const untrusted = input.ipKey === NO_IP;
  const ip = untrusted ? await untrustedCeiling.check(input.origin, now) : await perIp.check(`${input.origin}:${input.ipKey}`, now);
  // A visitor id known to the server limits that visitor; the shared "unknown" key identifies nobody.
  const identified = input.who && input.who !== NO_IP;
  const visitor = identified ? await perVisitor.check(`${input.origin}:${input.who}`, now) : ip;
  const blocked = [ip, visitor].find((r) => !r.ok);
  if (blocked) return { ok: false, reason: 'rate-limited', retryAfterS: blocked.retryAfterS };

  // The stored fingerprint of a signer who opted out changes every UTC day, like the detector's: no stable identifier.
  const purpose = input.optedOut ? `guestbook-visitor/v1/${utcDay(now)}` : 'guestbook-visitor/v1';
  const entry = await repo.addGuestbookEntry({
    ...checked.value,
    verdict: input.verdict,
    origin: input.origin,
    visitorHash: keyedHash(purpose, input.who ?? input.ipKey).slice(0, 32),
    at: now,
  });
  await Promise.all([store.incr(dup.mine, 1, DAY_MS, now), store.incr(dup.anyone, 1, HOUR_MS, now)]);
  return { ok: true, entry };
}
