import { SCENE } from '../scene/config';

export type Phase = 'drop' | 'walk' | 'arrival';

const { dropEnd, walkEnd, walkEndD } = SCENE.scroll;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function progressFromScroll(scrollY: number, scrollHeight: number, viewportH: number): number {
  const max = scrollHeight - viewportH;
  if (max <= 0) return 0;
  return clamp01(scrollY / max);
}

export function phaseOf(p: number): Phase {
  if (p < dropEnd) return 'drop';
  if (p < walkEnd) return 'walk';
  return 'arrival';
}

/** The landing's rotation about its bottom edge: 0 → 90° (flat on the mat) before the cross-fade starts. */
export function dropAngleDeg(p: number): number {
  return clamp01(p / SCENE.drop.fadeFrom) * SCENE.drop.maxAngleDeg;
}

/** With reduced motion the DOM page hands over to the mat at once, in this progress window (no overlap, no ghost). */
export const REDUCED_SWITCH = { from: 0.02, to: 0.03 } as const;

/** The DOM landing's opacity: fades at the end of the tilt; with reduced motion it simply gives way to the mat. */
export function landingOpacity(p: number, reduced: boolean): number {
  if (reduced) return 1 - clamp01((p - REDUCED_SWITCH.from) / (REDUCED_SWITCH.to - REDUCED_SWITCH.from));
  const from = SCENE.drop.fadeFrom;
  return 1 - clamp01((p - from) / (dropEnd - from));
}

/** Camera distance along the road: at −hinge until the drop ends, then linear to 42.5 m. */
export function cameraD(p: number, hinge: number): number {
  const t = clamp01((p - dropEnd) / (walkEnd - dropEnd));
  return -hinge + t * (walkEndD + hinge);
}

const LAST_YEAR = 2046;

/** How far along the walk the visitor is, 0 when the drop ends and 1 at the end of the scroll: the HUD timeline fill. */
export function walkFraction(p: number): number {
  return clamp01((p - dropEnd) / (1 - dropEnd));
}

/** The year the HUD timeline shows: 2006 when the walk starts, 2046 at the final item. */
export function walkYear(p: number): number {
  return Math.round(SCENE.exhibits.baseYear + walkFraction(p) * (LAST_YEAR - SCENE.exhibits.baseYear));
}

/** The scroll progress that puts the camera at distance d: the inverse of `cameraD` along the walk. */
export function progressForD(d: number, hinge: number): number {
  const t = clamp01((d + hinge) / (walkEndD + hinge));
  return dropEnd + t * (walkEnd - dropEnd);
}
