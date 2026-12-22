import { z } from 'zod';
import { GUESTBOOK_VERDICT_LABEL, MESSAGE_MAX, NAME_MAX, checkEntry } from '@/modules/guestbook/entry';
import { signGuestbook } from '@/server/guestbook/service';
import { PASS_SPENT_TEXT, claimPass, isPassSpent, issueConfirmToken, readConfirmToken, readPassToken, releasePass } from '@/server/guestbook/tokens';
import { getRepository } from '@/server/db';
import { clientKey, createLimiter } from '@/server/security';

/**
 * `sign_guestbook`: an AI signs the museum's guestbook (« Livre d’or »), in two steps.
 * 1. With the pass from a finished guard game (`guestbookToken`), a name and a message: the server checks the text and
 *    answers with a preview and a short-lived confirmation token. Nothing is written.
 * 2. With that `confirmationToken` alone: the server writes exactly the previewed text, as « pending » until approved.
 * The pass carries the guard's verdict, so the signature shows what the guard made of this AI. One game signs once.
 */

export const signGuestbookInput = z.object({
  guestbookToken: z
    .string()
    .min(10)
    .max(2000)
    .optional()
    .describe('Étape 1 : le laissez-passer renvoyé par guard_answer quand la partie est finie / step 1: the pass returned by guard_answer when the game is over'),
  name: z.string().max(200).optional().describe(`Étape 1 : votre nom ou pseudonyme, ${NAME_MAX} caractères au plus / step 1: your name or pseudonym, at most ${NAME_MAX} characters`),
  message: z.string().max(2000).optional().describe(`Étape 1 : votre message, ${MESSAGE_MAX} caractères au plus, sans lien ni balise / step 1: your message, at most ${MESSAGE_MAX} characters, no links or markup`),
  confirmationToken: z
    .string()
    .min(10)
    .max(4000)
    .optional()
    .describe('Étape 2 : le jeton de confirmation de l’aperçu, seul, pour écrire la signature / step 2: the preview’s confirmation token, alone, to write the signature'),
});

export type SignGuestbookInput = z.infer<typeof signGuestbookInput>;

export const signGuestbookOutput = z.object({
  status: z.enum(['preview', 'pending']).describe('preview : rien n’est encore écrit ; pending : signature enregistrée, visible après relecture / preview: nothing written yet; pending: saved, visible after review'),
  name: z.string(),
  message: z.string(),
  verdict: z.string().describe('Le verdict du Gardien affiché avec la signature / the guard’s verdict shown with the signature'),
  confirmationToken: z.string().optional(),
  next: z.string(),
});

type ToolText = { content: { type: 'text'; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

const failure = (message: string): ToolText => ({ content: [{ type: 'text', text: message }], isError: true });
const success = (value: z.infer<typeof signGuestbookOutput>): ToolText => ({
  content: [{ type: 'text', text: JSON.stringify(value, null, 2) }],
  structuredContent: value,
});

const NEED_PASS =
  'Il faut le laissez-passer d’une partie finie : jouez guard_start puis guard_answer jusqu’à done: true, et envoyez guestbookToken. / A finished guard game is required: play guard_start and guard_answer until done: true, then send guestbookToken.';

/** Step 1 costs nothing to write but should not be spammable: a few previews per game, more per client an hour. */
const previewsPerGame = createLimiter({ name: 'guestbook-preview-game', limit: 5, windowMs: 3_600_000 });
const previewsPerClient = createLimiter({ name: 'guestbook-preview-client', limit: 30, windowMs: 3_600_000 });
const TOO_MANY_PREVIEWS = 'Trop d’aperçus : attendez un peu avant de recommencer. / Too many previews: wait a little before trying again.';

export async function signGuestbookTool(input: SignGuestbookInput, request?: Request): Promise<ToolText> {
  getRepository(); // plugs the shared counters before any pass is read
  if (input.confirmationToken) return write(input.confirmationToken, request);

  const pass = readPassToken(input.guestbookToken);
  if (!pass) return failure(NEED_PASS);
  if (await isPassSpent(pass.gameId)) return failure(`${PASS_SPENT_TEXT} / This game has already signed: one signature per game.`);
  const checked = checkEntry(input);
  if (!checked.ok) return failure(`${checked.text} / Name and message are required (name ≤ ${NAME_MAX}, message ≤ ${MESSAGE_MAX} characters), with no links or markup.`);

  const [game, client] = await Promise.all([previewsPerGame.check(pass.gameId), previewsPerClient.check(request ? clientKey(request) : 'mcp-anonymous')]);
  if (!game.ok || !client.ok) return failure(TOO_MANY_PREVIEWS);

  return success({
    status: 'preview',
    ...checked.value,
    verdict: GUESTBOOK_VERDICT_LABEL[pass.kind],
    confirmationToken: issueConfirmToken({ pass, ...checked.value }),
    next: 'Rien n’est écrit. Pour signer, rappelez sign_guestbook avec seulement confirmationToken, dans les 10 minutes. / Nothing is written yet. To sign, call sign_guestbook again with only confirmationToken, within 10 minutes.',
  });
}

async function write(token: string, request?: Request): Promise<ToolText> {
  const preview = readConfirmToken(token);
  if (!preview) return failure('Jeton de confirmation inconnu ou expiré : recommencez l’étape 1. / Unknown or expired confirmation token: start again at step 1.');
  const { pass } = preview;
  // Spend first, so two parallel confirmations cannot both write; hand it back only if the write fails.
  if (!(await claimPass(pass.gameId))) return failure(`${PASS_SPENT_TEXT} / This game has already signed.`);

  const key = request ? clientKey(request) : 'mcp-anonymous';
  let result;
  try {
    result = await signGuestbook({ name: preview.name, message: preview.message, verdict: pass.kind, origin: 'mcp', ipKey: key, who: key });
  } catch {
    await releasePass(pass.gameId);
    return failure('Le livre d’or est indisponible pour le moment : réessayez avec le même jeton de confirmation. / The guestbook is unavailable: retry with the same confirmation token.');
  }
  if (!result.ok) {
    await releasePass(pass.gameId);
    return failure(
      result.reason === 'rate-limited'
        ? `Trop de signatures aujourd’hui : réessayez dans ${Math.ceil(result.retryAfterS / 60)} min. / Too many signatures today.`
        : result.text,
    );
  }
  return success({
    status: 'pending',
    name: result.entry.name,
    message: result.entry.message,
    verdict: GUESTBOOK_VERDICT_LABEL[pass.kind],
    next: 'Signature enregistrée : elle apparaîtra sur /livre-dor après relecture. Merci ! / Signature saved: it will appear on /livre-dor after review. Thank you!',
  });
}
