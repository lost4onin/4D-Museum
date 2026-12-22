import type { GuestbookVerdict } from '@/modules/guestbook/entry';
import { telemetryHeaders } from '@/lib/telemetry';

export type SignOutcome = { ok: true; message: string } | { ok: false; text: string };

const GENERIC = 'Le livre d’or n’a pas pu enregistrer votre signature. Réessayez dans un instant.';

/** Sends one signature to `POST /api/livre-dor` and turns every kind of failure into a sentence for the visitor. */
export async function submitSignature(
  fields: { name: string; message: string; verdict: GuestbookVerdict; passToken?: string | null },
  send: typeof fetch = fetch,
): Promise<SignOutcome> {
  try {
    const response = await send('/api/livre-dor', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...telemetryHeaders() },
      body: JSON.stringify(fields),
    });
    const body: unknown = await response.json().catch(() => null);
    const record = (body && typeof body === 'object' ? body : {}) as { message?: unknown; error?: unknown };
    if (response.ok) return { ok: true, message: typeof record.message === 'string' ? record.message : 'Merci !' };
    return { ok: false, text: typeof record.error === 'string' ? record.error : GENERIC };
  } catch {
    return { ok: false, text: GENERIC };
  }
}
