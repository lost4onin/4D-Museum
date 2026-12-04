import type { Evidence } from './contract';

/** Every match of `re` in the text, as evidence the UI can highlight. `re` must be global. */
export function matches(text: string, re: RegExp): Evidence[] {
  const out: Evidence[] = [];
  for (const m of text.matchAll(re)) {
    const quote = m[0].trim();
    if (!quote || m.index === undefined) continue;
    const start = m.index + m[0].indexOf(quote);
    out.push({ quote, start, end: start + quote.length });
  }
  return out;
}

/** Finds a quote the LLM gave back in the text: exact first, then ignoring case. Null when it is not really there. */
const QUOTE_MARKS = new Set(['«', '»', '"', '“', '”', ' ', ' ', '\n', '\t']);

/** Strips surrounding quote marks and spaces without a backtracking regex (the text comes from strangers). */
function unquote(quote: string): string {
  let start = 0;
  let end = quote.length;
  while (start < end && QUOTE_MARKS.has(quote[start])) start++;
  while (end > start && QUOTE_MARKS.has(quote[end - 1])) end--;
  return quote.slice(start, end);
}

export function locate(text: string, quote: string): Evidence | null {
  const q = unquote(quote);
  if (q.length < 2) return null;
  let start = text.indexOf(q);
  if (start < 0) start = text.toLowerCase().indexOf(q.toLowerCase());
  if (start < 0) return null;
  return { quote: text.slice(start, start + q.length), start, end: start + q.length };
}

/** Evidence without duplicates or overlaps, in reading order. */
export function dedupe(list: Evidence[]): Evidence[] {
  const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
  const out: Evidence[] = [];
  for (const e of sorted) {
    const last = out.at(-1);
    if (last && e.start < last.end) continue;
    out.push(e);
  }
  return out;
}

export const clamp = (v: number, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

/** The sentence around a position, to judge a figure by its context. */
export function sentenceAt(text: string, index: number): string {
  const before = text.slice(0, index);
  const start = Math.max(before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf('\n')) + 1;
  const rest = text.slice(index);
  const ends = ['.', '!', '?', '\n'].map((c) => rest.indexOf(c)).filter((i) => i >= 0);
  const end = ends.length ? index + Math.min(...ends) : text.length;
  return text.slice(start, end);
}
