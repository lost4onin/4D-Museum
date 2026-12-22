import { expandIPv6 } from '@/server/security/ip';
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

const COMMON_TLDS =
  'com|net|org|fr|io|co|me|ly|xyz|info|biz|ru|cn|tk|ws|to|app|dev|ai|gg|link|click|top|site|online|shop|be|ch|de|uk|us|eu|ca|tv|cc|vip|club|gl|gd|ee|im|sh|at|cm|ms|so|st|fm|pw|ml|ga|cf|gq|page|live|store|tech|cloud|work|pro|name|mobi|zip|mov|lol|rocks|in|jp|kr|br|au|nl|es|it|pl|se|no|fi|dk|pt|tr|ir|ua';
/** With spaces around the dot only these count: the short ones (« de », « me », « it ») are French or English words. */
const SPACED_TLDS = 'com|net|org|io|xyz|info|biz|ru|cn|tk|ws|ly|gl|cc|tv';

/** Look-alike letters (Cyrillic, Greek, a few Latin extensions) → the Latin letter they imitate. */
const CONFUSABLES: Record<string, string> = Object.fromEntries(
  [
    ['aаαɑ', 'a'], ['bьβ', 'b'], ['cсϲ', 'c'], ['dԁ', 'd'], ['eеε', 'e'], ['gɡ', 'g'], ['hһн', 'h'], ['iіιı', 'i'], ['jј', 'j'],
    ['kкκ', 'k'], ['lӏ', 'l'], ['mм', 'm'], ['nոη', 'n'], ['oоοσ', 'o'], ['pрρ', 'p'], ['sѕ', 's'], ['tтτ', 't'], ['uυμ', 'u'],
    ['vνѵ', 'v'], ['wԝ', 'w'], ['xхχ', 'x'], ['yуγ', 'y'], ['zᴢ', 'z'],
  ].flatMap(([chars, latin]) => Array.from(chars).map((c) => [c, latin])),
);
const STRONG_DOT = '\uE000';

/**
 * The text as a link would hide it: lower case, look-alikes turned into Latin letters, and every way of writing a dot
 * (`。`, `．`, `[.]`, `(.)`, `[dot]`) turned into a marker. A spoken « dot » between words and « point » before an
 * extension (« evil point com ») become a plain dot; « point » elsewhere is left alone.
 */
export function foldForLinks(text: string): string {
  const latin = Array.from(text.normalize('NFKC').toLowerCase(), (c) => CONFUSABLES[c] ?? c).join('');
  return latin
    .replaceAll(/[。｡．․‧﹒]/g, STRONG_DOT)
    .replaceAll(/\s?[[({]\s?(?:\.|dot|point)\s?[\])}]\s?/g, STRONG_DOT)
    .replaceAll(/(\w)\s+dot\s+(?=\w)/g, '$1.')
    .replaceAll(new RegExp(String.raw`(\w)\s+point\s+(?=(?:${SPACED_TLDS})\b(?!\s+[a-z]))`, 'g'), '$1.');
}

/** Rules run on the folded text with strong dots turned into plain ones; the strong ones also get an any-token rule. */
const LINK_RULES: RegExp[] = [
  /:\/\//,
  /\b(?:javascript|data|vbscript|mailto):/,
  /\bwww\s*\./,
  /\w@\w[\w-]*\.[a-z]{2,}/,
  new RegExp(String.raw`[a-z0-9]\.(?:${COMMON_TLDS})\b(?![a-z0-9])`),
  new RegExp(String.raw`\w\s+\.\s*(?:${SPACED_TLDS})\b`),
  // « evil. com » at the end or before a path; « Très bien. Net et précis » is a sentence.
  /\w\.\s+(?:com|net|org)(?=\/|[\s.!?)]*$)/,
  // A dotted quad (an IPv4 address), and the forms an IPv6 address takes.
  /\b(?:\d{1,3}\.){3}\d{1,3}\b/,
];
const STRONG_TLD_TOKEN = new RegExp(String.raw`[a-z0-9]${STRONG_DOT}[a-z]{2,24}\b`);

/** An IPv6 address (with a digit in it, so « e:: » at the end of a word is not one). */
const hasIPv6 = (text: string) => text.split(/[^0-9a-f:.]+/).some((token) => token.includes(':') && /\d/.test(token) && expandIPv6(token) !== null);

export function hasLink(text: string): boolean {
  const folded = foldForLinks(text);
  if (STRONG_TLD_TOKEN.test(folded)) return true;
  const plain = folded.replaceAll(STRONG_DOT, '.');
  return LINK_RULES.some((rule) => rule.test(plain)) || hasIPv6(plain);
}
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
    if (hasLink(text)) return fail('link');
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
