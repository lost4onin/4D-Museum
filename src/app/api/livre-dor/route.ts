import { z } from 'zod';
import { json, jsonError, tooMany } from '@/server/http';
import { GUESTBOOK_VERDICTS } from '@/modules/guestbook/entry';
import { PASS_SPENT_TEXT, claimPass, readPassToken, releasePass } from '@/server/guestbook/tokens';
import { getRepository } from '@/server/db';
import { signGuestbook } from '@/server/guestbook/service';
import { clientKey, guardRequest } from '@/server/security';
import { readPrivacy } from '@/server/telemetry';

/**
 * POST /api/livre-dor: a visitor signs the guestbook from the closing card. The entry waits for approval.
 * The verdict is stamped from the signed pass token the guard hands out when a game ends (the same proof as MCP);
 * without a valid token the entry is « non contrôlé ».
 * Opting out of telemetry does not block signing: it is an explicit act, and the visitor id is not stored with it.
 */

const MAX_BYTES = 4 * 1024;

const Body = z.object({
  name: z.string().max(200),
  message: z.string().max(2000),
  /** Display only: the stamped verdict comes from the signed pass token. */
  verdict: z.enum(GUESTBOOK_VERDICTS as [string, ...string[]]).optional(),
  passToken: z.string().max(4000).optional(),
});

export async function POST(request: Request) {
  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;
  const parsed = Body.safeParse(guarded.body);
  if (!parsed.success) return jsonError('invalid');

  getRepository(); // plugs the shared counters before any limit or spent pass is read
  const privacy = readPrivacy(request);
  const pass = readPassToken(parsed.data.passToken);
  // One finished game signs once, on the website and over MCP alike: spend it first, hand it back if the write fails.
  if (pass && !(await claimPass(pass.gameId))) return jsonError('invalid', PASS_SPENT_TEXT);
  let result;
  try {
    result = await signGuestbook({
      name: parsed.data.name,
      message: parsed.data.message,
      verdict: pass?.kind ?? 'none',
      origin: 'human',
      ipKey: clientKey(request),
      who: privacy.visitorId,
      optedOut: privacy.optedOut,
    });
  } catch {
    if (pass) await releasePass(pass.gameId);
    return jsonError('internal');
  }
  if (!result.ok) {
    if (pass) await releasePass(pass.gameId);
    if (result.reason === 'rate-limited') return tooMany(result.retryAfterS, 'Vous avez déjà beaucoup signé aujourd’hui. Revenez demain.');
    return jsonError('invalid', result.text);
  }
  return json({ ok: true, status: result.entry.status, message: 'Merci ! Votre signature sera visible après relecture.' }, { status: 201 });
}

