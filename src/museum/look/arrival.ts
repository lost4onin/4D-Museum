import { SCENE } from '@/lib/scene/config';

const A = SCENE.arrival;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Darkness `elapsed` seconds after it started moving from `from` to `to`: ease-in-out, instant with reduced motion. */
export function easedDarkness(from: number, to: number, elapsed: number, reduced: boolean): number {
  if (reduced) return to;
  return from + (to - from) * easeInOutCubic(elapsed / A.easeSeconds);
}

/**
 * The spotlight's level (0 → 1) as a theatre cue: it waits until the museum is dark, then opens over `spotRamp`;
 * leaving, it closes first and fast. `start` is its level when the darkness target last changed.
 */
export function spotLevel(start: number, fromDark: number, toDark: number, elapsed: number, reduced: boolean): number {
  const on = toDark > 0;
  if (reduced) return on ? 1 : 0;
  if (!on) return start * (1 - clamp01(elapsed / A.spotOff));
  const left = toDark > 0 ? 1 - clamp01(fromDark / toDark) : 0;
  const wait = left * A.easeSeconds + A.spotDelay;
  const k = easeInOutCubic((elapsed - wait) / A.spotRamp);
  return start + (1 - start) * k;
}
