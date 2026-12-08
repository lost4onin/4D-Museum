import { SCENE } from './config';

const TAU = Math.PI * 2;

/** Floating items bob ±6 cm on a 3 s ease-in-out loop (a sine is ease-in-out at both ends). */
export function bobOffset(tSec: number, reduced: boolean, period: number = SCENE.float.period): number {
  if (reduced) return 0;
  return SCENE.float.bob * Math.sin((TAU * tSec) / period);
}

/** The golden angle: neighbours' bob phases never line up. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Bob phase of the item at `index` along the road, in seconds of its loop. */
export function bobPhase(index: number, period: number = bobPeriod(index)): number {
  const turns = (index * GOLDEN_ANGLE) / TAU;
  return (turns - Math.floor(turns)) * period;
}

/** Bob period of the item at `index`: 3 to 3.6 s, so the items never bob in step. */
export function bobPeriod(index: number): number {
  const f = index * 0.618034;
  return SCENE.float.period + SCENE.float.periodSpread * (f - Math.floor(f));
}

/** One full turn every `hover.turnSeconds` while hovered, in radians within [0, 2π). */
export function hoverAngle(tSec: number): number {
  const turns = tSec / SCENE.hover.turnSeconds;
  return TAU * (turns - Math.floor(turns));
}

/** Hover spin speed (rad/s) after `heldSec` of hover: eases in over `hover.easeIn` s instead of starting at full speed. */
export function hoverSpinRate(heldSec: number): number {
  const t = Math.min(1, Math.max(0, heldSec / SCENE.hover.easeIn));
  return (TAU / SCENE.hover.turnSeconds) * t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/** Target darkness: the museum goes dark on arrival, by scroll or by proximity to the final item. */
export function darknessTarget(p: number, rToFinal: number): number {
  const arrived = p >= SCENE.scroll.walkEnd || rToFinal < SCENE.arrival.triggerR;
  return arrived ? SCENE.arrival.darkness : 0;
}

/** Linear fade from `from` to `to` over `arrival.seconds`; instant with reduced motion. */
export function darknessAt(from: number, to: number, elapsedSec: number, reduced: boolean): number {
  if (reduced) return to;
  const t = Math.min(1, Math.max(0, elapsedSec / SCENE.arrival.seconds));
  return from + (to - from) * t;
}
