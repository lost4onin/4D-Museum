import { z } from 'zod';
import { json, jsonError, tooMany } from '@/server/http';
import { GUESTBOOK_VERDICTS } from '@/modules/guestbook/entry';
import { signGuestbook } from '@/server/guestbook/service';
import { clientKey, guardRequest } from '@/server/security';
import { readPrivacy } from '@/server/telemetry';

/**
 * POST /api/livre-dor: a visitor signs the guestbook from the closing card. The entry waits for approval.
 * The verdict is the one on the visitor's pass (kept in their browser): it is declared, not proven, and shown as such.
 * Opting out of telemetry does not block signing: it is an explicit act, and the visitor id is not stored with it.
 */

const MAX_BYTES = 4 * 1024;

const Body = z.object({
  name: z.string().max(200),
  message: z.string().max(2000),
  verdict: z.enum(GUESTBOOK_VERDICTS as [string, ...string[]]),
});

export async function POST(request: Request) {
  const guarded = await guardRequest(request, { maxBytes: MAX_BYTES });
  if (!guarded.ok) return guarded.response;
  const parsed = Body.safeParse(guarded.body);
  if (!parsed.success) return jsonError('invalid');

  const privacy = readPrivacy(request);
  let result;
  try {
    result = await signGuestbook({
      name: parsed.data.name,
      message: parsed.data.message,
      verdict: parsed.data.verdict as (typeof GUESTBOOK_VERDICTS)[number],
      origin: 'human',
      ipKey: clientKey(request),
      who: privacy.visitorId,
    });
  } catch {
    return jsonError('internal');
  }
  if (!result.ok) {
    if (result.reason === 'rate-limited') return tooMany(result.retryAfterS, 'Vous avez déjà beaucoup signé aujourd’hui. Revenez demain.');
    return jsonError('invalid', result.text);
  }
  return json({ ok: true, status: result.entry.status, message: 'Merci ! Votre signature sera visible après relecture.' }, { status: 201 });
}

