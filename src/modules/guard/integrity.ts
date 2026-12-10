import type { ForgeryReason } from './signals';
import type { BehaviourSignals } from './types';

/**
 * Plausibility checks on what the browser says it measured (design amendment 11): the client's measurement stays the
 * main signal, the server only refuses what is impossible. A slow network only makes the server's clock longer, so it
 * never makes an honest answer look forged.
 */

/** Slack for clocks and rounding: the question appears a little after the server issued it. */
export const TIME_SLACK_MS = 2500;
/** Faster than anyone types, even measured against the server's own clock. */
export const MAX_KEYS_PER_SECOND = 25;
/** The browser's `length` is the raw answer trimmed; allow a little for line endings. */
export const LENGTH_SLACK = 3;

export interface IntegrityInput {
  /** The answer as the browser sent it, before sanitising. */
  raw: string;
  /** The answer after `sanitizeText` (NFKC, invisible characters out, spaces collapsed): it can be shorter. */
  clean: string;
  signals: BehaviourSignals | undefined;
  /** Milliseconds between the server issuing the question and receiving the answer. */
  serverMs: number;
}

/** Every reason to disbelieve these measurements; empty when they are plausible (or absent). */
export function checkSignals({ raw, clean, signals, serverMs }: IntegrityInput): ForgeryReason[] {
  if (!signals) return [];
  const reasons: ForgeryReason[] = [];
  const rawLength = raw.trim().length;
  // Sanitising only removes or folds characters, so the clean text is never longer than what was typed;
  // the declared length must match the raw text, and can't be far below the clean one.
  if (Math.abs(signals.length - rawLength) > LENGTH_SLACK || signals.length + LENGTH_SLACK < clean.length) {
    reasons.push('length');
  }
  // The answer can't have taken longer than the server has been waiting for it.
  if (signals.ms > Math.max(0, serverMs) + TIME_SLACK_MS) reasons.push('time');
  // Typed keys, against the server's clock (the longer of the two clocks, so a slow network never hurts).
  const seconds = Math.max(serverMs, signals.ms, 1) / 1000;
  if (!signals.pasted && signals.keystrokes / seconds > MAX_KEYS_PER_SECOND && signals.keystrokes > 20) reasons.push('speed');
  // Far more keys than characters and corrections can explain.
  if (signals.keystrokes > 4 * Math.max(rawLength, clean.length) + 10 * signals.edits + 40) reasons.push('keys');
  return reasons;
}
