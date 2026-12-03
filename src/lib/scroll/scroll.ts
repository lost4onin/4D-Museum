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

/** The DOM landing's opacity: fades at the end of the tilt, or over the whole drop with reduced motion. */
export function landingOpacity(p: number, reduced: boolean): number {
  const from = reduced ? 0 : SCENE.drop.fadeFrom;
  return 1 - clamp01((p - from) / (dropEnd - from));
}

/** Camera distance along the road: at −hinge until the drop ends, then linear to 42.5 m. */
export function cameraD(p: number, hinge: number): number {
  const t = clamp01((p - dropEnd) / (walkEnd - dropEnd));
  return -hinge + t * (walkEndD + hinge);
}
