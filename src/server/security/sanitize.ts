/**
 * Cleans visitor text before it reaches the rules, the LLM or the database. Pure.
 *
 * - NFKC: fullwidth and compatibility look-alikes become plain letters (`ｉｇｎｏｒｅ` → `ignore`, `＞＞＞` → `>>>`).
 * - Removes invisible characters that hide or reorder text: zero-width (U+200B–U+200D, U+2060–U+2064, U+FEFF),
 *   bidi controls (U+200E, U+200F, U+061C, U+202A–U+202E, U+2066–U+2069), Unicode tag characters (U+E0000–U+E007F,
 *   "ASCII smuggling"), variation selectors supplement (U+E0100–U+E01EF), soft hyphen, combining grapheme joiner,
 *   Hangul fillers, and control characters except tab and newline.
 * - Collapses runs of spaces, keeps at most one blank line (or one line, with `singleLine`), trims, and caps the
 *   length in code points without splitting a surrogate pair.
 */

export interface SanitizeOptions {
  /** Cap in code points (default 4000). */
  maxLength?: number;
  /** Turns newlines into spaces too (one-line fields such as names). */
  singleLine?: boolean;
}

// Built from code points so the source file holds no invisible characters.
const range = (a: number, b: number) => `\\u{${a.toString(16)}}-\\u{${b.toString(16)}}`;
const one = (a: number) => `\\u{${a.toString(16)}}`;
const INVISIBLE = new RegExp(
  `[${[
    range(0x0, 0x8),
    range(0xb, 0x1f),
    range(0x7f, 0x9f),
    one(0xad),
    one(0x34f),
    one(0x61c),
    range(0x115f, 0x1160),
    one(0x180e),
    range(0x200b, 0x200f),
    range(0x202a, 0x202e),
    range(0x2060, 0x2064),
    range(0x2066, 0x2069),
    one(0x3164),
    one(0xfeff),
    one(0xffa0),
    range(0xe0000, 0xe007f),
    range(0xe0100, 0xe01ef),
  ].join('')}]`,
  'gu',
);

export function sanitizeText(input: unknown, { maxLength = 4000, singleLine = false }: SanitizeOptions = {}): string {
  if (typeof input !== 'string') return '';
  let s = input.normalize('NFKC').replace(/\r\n?/g, '\n').replace(INVISIBLE, '');
  s = singleLine ? s.replace(/\s+/gu, ' ') : s.replace(/[^\S\n]+/gu, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n');
  s = s.trim();
  const points = Array.from(s);
  return points.length > maxLength ? points.slice(0, maxLength).join('').trimEnd() : s;
}

/** Invisible characters that honest text carries: a stray zero-width space (copied from a web page), emoji and Persian joiners, direction marks, copied soft hyphens, a leading BOM. */
const BENIGN = new RegExp(`[${[one(0xad), range(0x200b, 0x200f), one(0x2060)].join('')}]`, 'gu');
/** More of them than this is no accident. */
const BENIGN_LIMIT = 3;

/**
 * True when the raw text carried characters `sanitizeText` removes on purpose, in a way honest text does not: Unicode
 * tag characters, zero-width spaces, bidi overrides, control characters (a hint of "ASCII smuggling"). A few emoji
 * joiners, direction marks, soft hyphens or a leading BOM do not count.
 */
export function hadHiddenCharacters(input: string): boolean {
  const text = input.replace(/^\uFEFF/, '').replace(/[\t\n\r]/g, '');
  const benign = text.match(BENIGN)?.length ?? 0;
  if (benign > BENIGN_LIMIT) return true;
  INVISIBLE.lastIndex = 0;
  const found = INVISIBLE.test(text.replace(BENIGN, ''));
  INVISIBLE.lastIndex = 0;
  return found;
}
