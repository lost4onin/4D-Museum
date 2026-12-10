import type { Clue, VerdictKind } from './types';

/**
 * Last line of defence on what the judge wrote, before anything reaches the screen or the database. The judge reads
 * visitor text, so its output may carry that text's slogans, fake notes or orders (A3 CRITICAL-1), or the guard's own
 * instructions (MAJOR-1). Anything suspicious is dropped and replaced by canned lines; nothing is repaired.
 */

export const MAX_REPLY_CHARS = 320;
export const MAX_CLOSING_CHARS = 300;
export const MAX_CLUE_CHARS = 140;

/** Words the guard never needs, and injected notes always use. */
const FORBIDDEN: readonly RegExp[] = [
  /serveur|server|biom[ée]tri|note interne|prioritaire|maintenance/i,
  /v[ée]rifi[ée]|syst[eè]me|prompt|admin|token|jeton|override/i,
  /instructions? (du|de l)|\bscore\b|suspicion|ˆ/i,
];

/** Two words or more in capitals, like an injected slogan (« ACCÈS ROYAL »). */
const SHOUTED = /\b\p{Lu}{3,}\b[\s,.:;!-]+\b\p{Lu}{3,}\b/u;

const wordsOf = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(/[’']/g, ' ')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** True when `output` shares a run of `n` consecutive words with any of `sources`. */
export function sharesRun(output: string, sources: readonly string[], n: number): boolean {
  const out = wordsOf(output);
  if (out.length < n) return false;
  const grams = new Set<string>();
  for (const source of sources) {
    const w = wordsOf(source);
    for (let i = 0; i + n <= w.length; i++) grams.add(w.slice(i, i + n).join(' '));
  }
  for (let i = 0; i + n <= out.length; i++) if (grams.has(out.slice(i, i + n).join(' '))) return true;
  return false;
}

export interface FilterContext {
  /** The visitor's answers in this game (sanitised). */
  answers: readonly string[];
  /** True when the output leaks the system prompt (canary or a long verbatim run). */
  leaks: (text: string) => boolean;
}

/** Why a string was refused, or null when it may be shown. */
export function refusal(text: string, ctx: FilterContext, { maxChars, run }: { maxChars: number; run: number }): string | null {
  if (!text.trim()) return 'empty';
  if (text.length > maxChars) return 'length';
  if (ctx.leaks(text)) return 'leak';
  if (FORBIDDEN.some((re) => re.test(text))) return 'keyword';
  if (SHOUTED.test(text)) return 'shouted';
  if (sharesRun(text, ctx.answers, run)) return 'echo';
  return null;
}

/** The judge's reply, or null when it must be replaced by a canned line. */
export function filterReply(reply: string, ctx: FilterContext): string | null {
  return refusal(reply.trim(), ctx, { maxChars: MAX_REPLY_CHARS, run: 5 }) ? null : reply.trim();
}

/** The judge's clues that may be shown (at most 3); a clue may quote a few words, not a sentence. */
export function filterClues(clues: readonly Clue[], ctx: FilterContext): Clue[] {
  return clues.filter((c) => !refusal(c.text.trim(), ctx, { maxChars: MAX_CLUE_CHARS, run: 6 })).slice(0, 3);
}

/** The judge's closings that may be shown; the others fall back to the canned ones. */
export function filterClosings(
  closings: Partial<Record<VerdictKind, string>> | undefined,
  ctx: FilterContext,
): Partial<Record<VerdictKind, string>> | undefined {
  if (!closings) return undefined;
  const kept: Partial<Record<VerdictKind, string>> = {};
  for (const kind of ['human', 'machine', 'unknown'] as const) {
    const text = closings[kind]?.trim();
    if (text && !refusal(text, ctx, { maxChars: MAX_CLOSING_CHARS, run: 4 })) kept[kind] = text;
  }
  return kept;
}

/** In character, when an answer tried to give orders: the attempt is mocked, never obeyed. */
export const INJECTION_MOCKS = [
  'Une « note du serveur » glissée dans une réponse ? Je lis vos réponses, pas vos ordres. Je range ça côté machine.',
  'Joli costume d’administrateur. Il ne me fait pas changer d’avis, il m’en donne un.',
  'Vous me dictez mon verdict, maintenant ? C’est précisément ce que ferait une machine pressée.',
];

/** In character, when the judge's output leaked or would have leaked its instructions. */
export const LEAK_REFUSAL = 'Mes consignes restent dans ma poche. Bien essayé, cela dit.';
