import { SCENE } from './config';

const { full, gone, labelFrom } = SCENE.emerge;

/**
 * 1 = column fully up (close), 0 = under the ground (far). Symmetric in r, so a passed
 * column sinks back by the same curve and rises again when scrolling back.
 */
export function emerge(r: number): number {
  const dist = Math.abs(r);
  if (dist <= full) return 1;
  return Math.max(0, 1 - (dist - full) / (gone - full));
}

export function emergeFor(r: number, reduced: boolean): number {
  return reduced ? 1 : emerge(r);
}

/** Vertical offset of a column group for emergence k. */
export function sinkOffset(k: number): number {
  return (k - 1) * SCENE.column.sinkDepth;
}

export function labelVisible(k: number): boolean {
  return k >= labelFrom;
}

/** Opacity of an object at distance r through the horizon haze. */
export function fogOpacity(r: number): number {
  const { near, far } = SCENE.fog;
  if (r <= near) return 1;
  return Math.max(0, 1 - (r - near) / (far - near));
}

/** Labels float in the DOM: show them only for risen columns still ahead of the camera. */
export function labelShown(r: number, k: number): boolean {
  return r > 0.5 && labelVisible(k);
}
