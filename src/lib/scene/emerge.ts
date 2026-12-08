import { SCENE } from './config';

const { full, gone, itemFrom, back, labelFromU, springUp, springDown } = SCENE.emerge;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Hermite smoothstep of t in [0, 1]. */
export const smoothstep = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** C2 smootherstep of t in [0, 1]. */
export const smootherstep = (t: number) => {
  const x = clamp01(t);
  return x * x * x * (x * (6 * x - 15) + 10);
};

/**
 * Emergence progress u in [0, 1] for a column r metres from the camera: 0 beyond 30 m, 1 within 13 m. Symmetric in r,
 * so a passed column sinks back by the same curve and rises again when scrolling back.
 */
export function emergeU(r: number): number {
  return clamp01((gone - Math.abs(r)) / (gone - full));
}

/** How far up the column is, for progress u: easeOutCubic, so it launches out of the ground and settles with weight. */
export function riseOf(u: number): number {
  return 1 - Math.pow(1 - clamp01(u), 3);
}

/** The inverse of `riseOf`: the progress u at which the column is `rise` up. */
export function uOfRise(rise: number): number {
  return 1 - Math.cbrt(1 - clamp01(rise));
}

/** The column's target rise at distance r: 1 = fully up, 0 = under the ground. */
export function emerge(r: number): number {
  return riseOf(emergeU(r));
}

/** With reduced motion every column already stands. */
export function emergeFor(r: number, reduced: boolean): number {
  return reduced ? 1 : emerge(r);
}

/** Vertical offset of a column for its rise (0 = sunk `sinkDepth` below the floor). */
export function sinkOffset(rise: number): number {
  return (rise - 1) * SCENE.column.sinkDepth;
}

/** Spring halflife for a column moving toward `goal`: rising is slower and heavier than sinking out of the way. */
export function riseHalflife(rise: number, goal: number): number {
  return goal >= rise ? springUp : springDown;
}

/** The item's own progress v: 0 until its column is 91 % up (u = 0.55), then 0 → 1 while it lifts off and settles. */
export function itemPhase(rise: number): number {
  return clamp01((uOfRise(rise) - itemFrom) / (1 - itemFrom));
}

/** Back.Out easing (overshoot constant c): about +10 % at v ≈ 0.6 for the default, exactly 1 at v = 1. */
export function backOut(v: number, c: number = back): number {
  const t = clamp01(v) - 1;
  return 1 + (c + 1) * t * t * t + c * t * t;
}

/** Height of the item above its abacus: it rests on the column, then floats up to `float.height`, overshooting a little. */
export function itemLift(v: number): number {
  return SCENE.float.height * backOut(v);
}

/** The bob fades in only once the item has lifted. */
export function bobWeight(v: number): number {
  return smootherstep((v - 0.8) / 0.2);
}

/** Glow, sparks and the item's shadow on the abacus appear as the item lifts. */
export function itemFade(v: number): number {
  return smoothstep((v - 0.5) / 0.5);
}

/** A short gold glint as the item locks into its float: 0 before v = 0.7 and at rest (v = 1), peaking at v = 0.85. */
export function glint(v: number): number {
  const s = Math.sin(Math.PI * clamp01((v - 0.7) / 0.3));
  return s * s;
}

/** The gold rim of the opening catches the light while the marble passes through it (peak at u = 0.25). */
export function rimPulse(u: number): number {
  return Math.sin(Math.PI * clamp01(u / 0.5));
}

/** A risen column (and its item) can be hovered and clicked. */
export function isRisen(rise: number): boolean {
  return uOfRise(rise) >= labelFromU;
}

/**
 * The label shows for an item ahead of the camera, close enough (u ≥ 0.98 by distance, which also holds with reduced
 * motion, where every column stands) and whose column is up.
 */
export function labelShown(r: number, rise: number): boolean {
  return r > 0.5 && emergeU(r) >= labelFromU && isRisen(rise);
}

/** Opacity of an object at distance r through the horizon haze. */
export function fogOpacity(r: number): number {
  const { near, far } = SCENE.fog;
  if (r <= near) return 1;
  return Math.max(0, 1 - (r - near) / (far - near));
}
