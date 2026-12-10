/**
 * « VOUS ÊTES DÉMASQUÉ »: a caption in the spirit of a famous « you died » screen, shown once when the guard's verdict is
 * « Machine suspectée ». Homage only: its own words, its own fonts, no borrowed art.
 */
export interface CaptionTimings {
  /** Fade-in with a slight zoom, ms. */
  in: number;
  hold: number;
  out: number;
}

/** Reduced motion: no zoom, shorter, still readable. */
export function captionTimings(reduced: boolean): CaptionTimings {
  return reduced ? { in: 200, hold: 1800, out: 200 } : { in: 1500, hold: 2500, out: 800 };
}

export type CaptionPhase = 'in' | 'hold' | 'out' | 'done';

/** Where the caption is `elapsed` ms after it appeared. */
export function captionPhase(elapsed: number, t: CaptionTimings): CaptionPhase {
  if (elapsed < t.in) return 'in';
  if (elapsed < t.in + t.hold) return 'hold';
  if (elapsed < t.in + t.hold + t.out) return 'out';
  return 'done';
}

export const CAPTION_TEXT = 'VOUS ÊTES DÉMASQUÉ';

/** Only a suspected machine is unmasked. */
export const unmasks = (kind: 'human' | 'machine' | 'unknown'): boolean => kind === 'machine';
