import { SCENE } from './config';

/**
 * The Ionic order's profiles, as plain numbers (metres, base at y = 0, axis on y). The museum's column builder turns
 * them into meshes; keeping them pure lets the proportions be tested without WebGL.
 */

const C = SCENE.column;

export type Pt = readonly [number, number];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Heights of the parts, bottom to top. */
export const IONIC = {
  plinthTop: 0.14,
  shaftFrom: C.shaftFrom,
  shaftTo: C.shaftTo,
  astragal: { y: 1.845, tube: 0.014 },
  echinus: { from: 1.858, to: 1.94, out: 0.07 },
  eggs: 16,
  canalis: { from: 1.95, to: 2.08, halfX: 0.3, halfZ: 0.29 },
  volute: { x: 0.32, y: 1.955, r0: 0.115, rEye: 0.02, turns: 2.5, band: 0.76, depth: 0.018 },
  pulvinus: { halfZ: 0.3, rEnd: 0.115, rWaist: 0.088 },
  abacusFrom: 2.08,
  /** Fraction of each flute period left flat between flutes (the fillet). */
  fillet: 0.18,
  /** Flute depth as a fraction of its width (a segmental flute, shallower than a half circle). */
  fluteDepth: 0.35,
  /** Flutes fade out over this length at both ends of the shaft (the rounded flute ends). */
  fluteEnd: 0.06,
  /** The shaft flares into the base and under the astragal (the apophyges). */
  flare: { bottom: 0.018, top: 0.012, length: 0.05 },
} as const;

/** Shaft radius at t in [0, 1] of its height, without flutes or flare: entasis, constant up to a third then convex. */
export function entasisRadius(t: number): number {
  const s = clamp01((clamp01(t) - 1 / 3) / (2 / 3));
  return C.shaftR * (1 - C.entasis * s * s);
}

/** Radius of the shaft's core at height y (m above the base): entasis plus the apophyge flares at both ends. */
export function shaftRadius(y: number): number {
  const h = IONIC.shaftTo - IONIC.shaftFrom;
  const rel = y - IONIC.shaftFrom;
  const { bottom, top, length } = IONIC.flare;
  const fb = 1 - smooth(0, length, rel);
  const ft = 1 - smooth(0, length, h - rel);
  return entasisRadius(rel / h) + bottom * fb * fb + top * ft * ft;
}

/** How much of the full flute depth applies at height y: 0 at the ends, 1 along the shaft. */
export function fluteFade(y: number): number {
  const rel = y - IONIC.shaftFrom;
  const h = IONIC.shaftTo - IONIC.shaftFrom;
  const e = IONIC.fluteEnd;
  return smooth(0.012, e, rel) * smooth(0.012, e, h - rel);
}

/** Flute depth in metres for a shaft of radius r. */
export function fluteDepthAt(r: number): number {
  const width = ((1 - IONIC.fillet) * 2 * Math.PI * r) / C.flutes;
  return IONIC.fluteDepth * width;
}

/**
 * Relative depth (0 on the fillet, 1 at the flute's centre) at position s in [0, 1) across one flute period, where
 * the fillet is centred on s = 0. A circular segment, so the flute walls meet the fillet at an angle: a crisp edge.
 */
export function fluteProfile(s: number): number {
  const f = IONIC.fillet;
  const x = s - Math.floor(s);
  if (x <= f / 2 || x >= 1 - f / 2) return 0;
  const u = (x - 0.5) / ((1 - f) / 2);
  return Math.sqrt(Math.max(0, 1 - u * u));
}

/** Cross-section samples of one flute period: the two fillet edges and `inner` points across the flute. */
export function fluteSamples(inner = 8): number[] {
  const f = IONIC.fillet;
  const s = [f / 2];
  for (let k = 1; k <= inner; k++) s.push(f / 2 + ((1 - f) * k) / (inner + 1));
  s.push(1 - f / 2);
  return s;
}

/** Profile of the attic base (r, y), bottom to top: torus, fillet, scotia, fillet, torus, into the shaft. */
export function atticBaseProfile(arc = 10): Pt[] {
  const pts: Pt[] = [];
  const torus = (cx: number, cy: number, r: number) => {
    for (let i = 0; i <= arc; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / arc;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  pts.push([0.3, IONIC.plinthTop]);
  torus(0.36, 0.1875, 0.0475);
  pts.push([0.335, 0.236], [0.335, 0.24]);
  for (let i = 1; i < arc; i++) {
    const t = i / arc;
    pts.push([0.335 + (0.305 - 0.335) * t - 0.026 * Math.sin(Math.PI * t), 0.24 + 0.035 * t]);
  }
  pts.push([0.305, 0.275], [0.305, 0.28]);
  torus(0.285, 0.305, 0.025);
  pts.push([shaftRadius(IONIC.shaftFrom), IONIC.shaftFrom]);
  return pts;
}

/** Which samples of the attic base profile lie in the scotia (the shadowed hollow). */
export const inScotia = (y: number) => y > 0.236 && y < 0.28;

/** The echinus (ovolo under the volutes), from the astragal outward and up, closed at the axis. */
export function echinusProfile(n = 10): Pt[] {
  const { from, to, out } = IONIC.echinus;
  const r0 = shaftRadius(IONIC.shaftTo);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI / 2) * (i / n);
    pts.push([r0 + out * Math.sin(a), from + (to - from) * (1 - Math.cos(a))]);
  }
  pts.push([0, to]);
  return pts;
}

/** Radius of the echinus surface at height y, for placing the eggs on it. */
export function echinusRadiusAt(y: number): number {
  const { from, to, out } = IONIC.echinus;
  const c = 1 - clamp01((y - from) / (to - from));
  return shaftRadius(IONIC.shaftTo) + out * Math.sin(Math.acos(c));
}

/**
 * The volute's spiral ribbon on a face, around its eye at (0, 0): a logarithmic spiral from `r0` at the top, turning
 * outward first (clockwise seen from the front for the right-hand volute), down to the eye. Returns the outer and
 * inner edges of the ribbon; `mirror` flips it for the left-hand volute.
 */
export function volutePoints(n = 140, mirror = false): { outer: Pt[]; inner: Pt[] } {
  const { r0, rEye, turns, band } = IONIC.volute;
  const total = 2 * Math.PI * turns;
  const k = Math.log(r0 / rEye) / total;
  const outer: Pt[] = [];
  const inner: Pt[] = [];
  const sx = mirror ? -1 : 1;
  for (let i = 0; i <= n; i++) {
    const th = (total * i) / n;
    const r = r0 * Math.exp(-k * th);
    const a = Math.PI / 2 - th;
    const c = Math.cos(a);
    const s = Math.sin(a);
    outer.push([sx * r * c, r * s]);
    inner.push([sx * r * band * c, r * band * s]);
  }
  return { outer, inner };
}

/** The bolster (pulvinus) along z, as a lathe profile (r, z): full at both faces, pinched at the waist by the balteus. */
export function pulvinusProfile(n = 12): Pt[] {
  const { halfZ, rEnd, rWaist } = IONIC.pulvinus;
  const pts: Pt[] = [[0, -halfZ]];
  for (let i = 0; i <= n; i++) {
    const z = -halfZ + (2 * halfZ * i) / n;
    const w = 1 - (z / halfZ) ** 2;
    pts.push([rEnd - (rEnd - rWaist) * w, z]);
  }
  pts.push([0, halfZ]);
  return pts;
}

/**
 * Baked ambient occlusion for a vertex: darker toward the ground (contact), on faces turned down, and by a local
 * factor (inside a flute, in the scotia, under the abacus). Returns a multiplier in (0, 1].
 */
export function bakedAO(y: number, ny: number, local = 1): number {
  const sky = 0.8 + 0.2 * (ny * 0.5 + 0.5);
  const ground = 0.7 + 0.3 * smooth(0, 0.4, y);
  return sky * ground * local;
}
