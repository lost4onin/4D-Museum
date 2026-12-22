import { sanitizeText } from '@/server/security/sanitize';

/**
 * The guestbook (« Livre d’or »): what a signature is, and the rules a name and a message must meet. Pure, shared by the
 * website's route, the MCP tool and the dialog. Nothing here ever produces HTML: signatures are shown as plain text.
 */

export const NAME_MAX = 40;
export const MESSAGE_MAX = 280;
export const MESSAGE_MIN = 3;

export type GuestbookVerdict = 'human' | 'machine' | 'unknown' | 'none';
export type GuestbookOrigin = 'human' | 'mcp';
export type GuestbookStatus = 'pending' | 'approved' | 'rejected';
export const GUESTBOOK_STATUSES: readonly GuestbookStatus[] = ['pending', 'approved', 'rejected'];

export const GUESTBOOK_VERDICTS: readonly GuestbookVerdict[] = ['human', 'machine', 'unknown', 'none'];

export const GUESTBOOK_VERDICT_LABEL: Record<GuestbookVerdict, string> = {
  human: 'Humain certifié',
  machine: 'Machine suspectée',
  unknown: 'Indéterminé',
  none: 'Visiteur non contrôlé',
};

export const GUESTBOOK_ORIGIN_LABEL: Record<GuestbookOrigin, string> = {
  human: 'Humain',
  mcp: 'IA via MCP',
};

export type EntryProblem = 'name' | 'message' | 'link' | 'markup';

export const PROBLEM_TEXT: Record<EntryProblem, string> = {
  name: `Indiquez un nom ou un pseudonyme (${NAME_MAX} caractères au plus).`,
  message: `Écrivez un message de ${MESSAGE_MIN} à ${MESSAGE_MAX} caractères.`,
  link: 'Les liens et les adresses ne sont pas acceptés dans le livre d’or.',
  markup: 'Le livre d’or n’accepte que du texte simple : pas de balises ni de code.',
};

const COMMON_TLDS = 'com|net|org|fr|io|co|me|ly|xyz|info|biz|ru|cn|tk|ws|to|app|dev|ai|gg|link|click|top|site|online|shop|be|ch|de|uk|us|eu|ca|tv|cc|vip|club';
/** A scheme (`https://`, `javascript:`), `www.`, a mail address, or a bare domain on a common extension. */
const LINK = new RegExp(
  String.raw`(?:[a-z][a-z0-9+.-]*:\/\/|\b(?:javascript|data|vbscript|mailto):|\bwww\s*\.|[\w.+-]+@[\w-]+\.[a-z]{2,}|\b[a-z0-9-]{2,}\s?\.\s?(?:${COMMON_TLDS})\b(?![a-z0-9]))`,
  'i',
);
/** Tags, entities, and Markdown links or images. */
const MARKUP = /[<>]|&#?\w+;|\]\s*\(/;

export interface EntryFields {
  name: string;
  message: string;
}

export type EntryCheck = { ok: true; value: EntryFields } | { ok: false; problem: EntryProblem; text: string };

const fail = (problem: EntryProblem): EntryCheck => ({ ok: false, problem, text: PROBLEM_TEXT[problem] });

/** Cleans a name and a message and refuses anything with a link or markup. Lengths are in code points. */
export function checkEntry(input: { name?: unknown; message?: unknown }): EntryCheck {
  const rawName = typeof input.name === 'string' ? input.name : '';
  const rawMessage = typeof input.message === 'string' ? input.message : '';
  const name = sanitizeText(rawName, { maxLength: NAME_MAX + 1, singleLine: true });
  const message = sanitizeText(rawMessage, { maxLength: MESSAGE_MAX + 1 });
  if (name.length === 0 || Array.from(name).length > NAME_MAX) return fail('name');
  if (Array.from(message).length < MESSAGE_MIN || Array.from(message).length > MESSAGE_MAX) return fail('message');
  for (const text of [name, message]) {
    if (MARKUP.test(text)) return fail('markup');
    if (LINK.test(text)) return fail('link');
  }
  return { ok: true, value: { name, message } };
}

export const isGuestbookVerdict = (value: unknown): value is GuestbookVerdict =>
  typeof value === 'string' && (GUESTBOOK_VERDICTS as readonly string[]).includes(value);

export interface GuestbookEntry {
  id: string;
  createdAt: number;
  name: string;
  message: string;
  verdict: GuestbookVerdict;
  origin: GuestbookOrigin;
  status: GuestbookStatus;
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

export const formatSignedOn = (at: number): string => dateFormat.format(new Date(at));

/** Screen-reader sentence for one signature: « Signé par Ada le 3 décembre 2026 : Humain certifié, IA via MCP ». */
export function describeEntry(entry: Pick<GuestbookEntry, 'name' | 'createdAt' | 'verdict' | 'origin'>): string {
  return `Signé par ${entry.name} le ${formatSignedOn(entry.createdAt)} : ${GUESTBOOK_VERDICT_LABEL[entry.verdict]}, ${GUESTBOOK_ORIGIN_LABEL[entry.origin]}.`;
}
