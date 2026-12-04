import type { BehaviourSignals } from './types';

/** Counts what the visitor does while writing one answer. Pure: the UI feeds it events. */
export interface KeyTracker {
  startedAt: number;
  keystrokes: number;
  edits: number;
  pasted: boolean;
}

export function startTracking(now: number): KeyTracker {
  return { startedAt: now, keystrokes: 0, edits: 0, pasted: false };
}

/**
 * One `input` event, by its inputType (works for physical and on-screen keyboards alike).
 * Typing counts as a keystroke, deleting as an edit, pasting or dropping text as a paste.
 */
export function trackInput(t: KeyTracker, inputType: string): KeyTracker {
  if (inputType.startsWith('delete')) return { ...t, edits: t.edits + 1 };
  if (inputType === 'insertFromPaste' || inputType === 'insertFromDrop') return { ...t, pasted: true };
  if (inputType === '' || inputType.startsWith('insert')) return { ...t, keystrokes: t.keystrokes + 1 };
  return t;
}

export function trackPaste(t: KeyTracker): KeyTracker {
  return { ...t, pasted: true };
}

export function finishTracking(t: KeyTracker, text: string, now: number): BehaviourSignals {
  return {
    ms: Math.max(0, Math.round(now - t.startedAt)),
    keystrokes: t.keystrokes,
    pasted: t.pasted,
    edits: t.edits,
    length: text.trim().length,
  };
}

/** The "COLLÉ / 0 FRAPPE / 0,4 S" tag shown under a pasted answer. */
export function pastedTag(s: BehaviourSignals): string {
  const seconds = (s.ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  return `COLLÉ / ${s.keystrokes} FRAPPE${s.keystrokes > 1 ? 'S' : ''} / ${seconds} S`;
}
