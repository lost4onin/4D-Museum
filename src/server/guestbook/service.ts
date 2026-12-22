import { type EntryProblem, type GuestbookEntry, type GuestbookOrigin, type GuestbookVerdict, checkEntry } from '@/modules/guestbook/entry';
import { getRepository, type Repository } from '@/server/db';
import { createLimiter, keyedHash } from '@/server/security';

/**
 * Signing the guestbook, for the website and for MCP: validate the text, apply the rate limits, store it as `pending`.
 * Only entries an admin approves ever appear on /livre-dor.
 */

const DAY_MS = 86_400_000;
/** A visitor (or an AI client) signs a few times a day at most; an IP is allowed a little more, for shared networks. */
export const perVisitor = createLimiter({ name: 'guestbook-visitor', limit: 3, windowMs: DAY_MS });
export const perIp = createLimiter({ name: 'guestbook-ip', limit: 6, windowMs: DAY_MS });

export interface SignInput {
  name: unknown;
  message: unknown;
  verdict: GuestbookVerdict;
  origin: GuestbookOrigin;
  /** `clientKey(request)`: the IP bucket. */
  ipKey: string;
  /** The browser's visitor id, or the MCP client's key. */
  who: string | null;
}

export type SignResult =
  | { ok: true; entry: GuestbookEntry }
  | { ok: false; reason: 'invalid'; problem: EntryProblem; text: string }
  | { ok: false; reason: 'rate-limited'; retryAfterS: number };

/** Text first (it costs nothing), then the limits, then the write. */
export async function signGuestbook(input: SignInput, repo: Repository = getRepository(), now = Date.now()): Promise<SignResult> {
  const checked = checkEntry(input);
  if (!checked.ok) return { ok: false, reason: 'invalid', problem: checked.problem, text: checked.text };

  const ip = await perIp.check(`${input.origin}:${input.ipKey}`, now);
  const visitor = input.who ? await perVisitor.check(`${input.origin}:${input.who}`, now) : ip;
  const blocked = [ip, visitor].find((r) => !r.ok);
  if (blocked) return { ok: false, reason: 'rate-limited', retryAfterS: blocked.retryAfterS };

  const entry = await repo.addGuestbookEntry({
    ...checked.value,
    verdict: input.verdict,
    origin: input.origin,
    visitorHash: keyedHash('guestbook-visitor/v1', input.who ?? input.ipKey).slice(0, 32),
    at: now,
  });
  return { ok: true, entry };
}
