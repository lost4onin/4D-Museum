import type { Hit } from './types';

/**
 * Machine suspicion, 0 (surely human) to 100 (surely a machine).
 *
 * - Signal score: starts at 50; each answer moves it by its machine weights minus its human weights,
 *   capped at ±30 per answer so that a single answer can't decide the game alone. A signal seen again
 *   counts for less each time (1, 1/2, 1/3…): the same evidence repeated says little new.
 * - Final score: 45 % signals + 55 % LLM judge when the judge answered, signals alone otherwise.
 * - Verdict: ≥ 62 machine, ≤ 38 human, anything between is "Indéterminé".
 */

export const PER_ANSWER_CAP = 30;
export const SIGNAL_WEIGHT = 0.45;
export const THRESHOLDS = { machine: 62, human: 38 } as const;
/** Distance from 50 at which the evidence is strong enough to stop before the 8th answer. */
export const DECISIVE_GAP = 32;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Net machine points of one answer; `seen` counts earlier sightings of each signal and is updated. */
export function answerDelta(hits: readonly Hit[], seen: Map<string, number> = new Map()): number {
  const raw = hits.reduce((sum, h) => {
    const before = seen.get(h.id) ?? 0;
    seen.set(h.id, before + 1);
    const weight = h.weight / (before + 1);
    return sum + (h.side === 'machine' ? weight : -weight);
  }, 0);
  return clamp(raw, -PER_ANSWER_CAP, PER_ANSWER_CAP);
}

export function signalScore(perAnswer: readonly (readonly Hit[])[]): number {
  const seen = new Map<string, number>();
  return Math.round(clamp(50 + perAnswer.reduce((s, hits) => s + answerDelta(hits, seen), 0), 0, 100));
}

/** The LLM may answer 0–1 or 0–100; both become 0–100. */
export function normaliseSuspicion(value: number): number {
  const pct = value > 0 && value <= 1 && !Number.isInteger(value) ? value * 100 : value;
  return Math.round(clamp(pct, 0, 100));
}

export function combineScores(signal: number, llm: number | null): number {
  if (llm === null) return signal;
  return Math.round(SIGNAL_WEIGHT * signal + (1 - SIGNAL_WEIGHT) * llm);
}

export function isDecisive(score: number): boolean {
  return Math.abs(score - 50) >= DECISIVE_GAP;
}

/** How far the judge may pull the score away from the measured signals, in points. */
export const LLM_BOUND = 45;
/** Weight of the newest judge reading in the running average (the rest is the earlier turns). */
export const SMOOTHING = 0.5;

/**
 * The judge's suspicion across turns as an exponential moving average, so one noisy (or manipulated) reading can't
 * swing the verdict. `null` readings (judge unavailable) are skipped. When an answer tried to give orders
 * (`injected[i]`), that turn's reading may raise the suspicion but never lower it. Null when the judge never answered.
 */
export function smoothSuspicion(readings: readonly (number | null)[], injected: readonly boolean[] = []): number | null {
  let avg: number | null = null;
  readings.forEach((r, i) => {
    if (r === null) return;
    // An answer that gives orders is never evidence of a human, whatever the judge was talked into.
    const value = injected[i] ? Math.max(50, normaliseSuspicion(r)) : normaliseSuspicion(r);
    if (avg === null) avg = value;
    else {
      const next: number = SMOOTHING * value + (1 - SMOOTHING) * avg;
      avg = injected[i] ? Math.max(avg, next) : next;
    }
  });
  return avg === null ? null : Math.round(avg);
}

/** The judge's say, kept within LLM_BOUND points of the signals. */
export function boundLlm(signal: number, llm: number | null): number | null {
  return llm === null ? null : Math.round(clamp(llm, signal - LLM_BOUND, signal + LLM_BOUND));
}
