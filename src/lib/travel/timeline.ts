/**
 * The HUD timeline's maths: the year under the visitor's eyes comes from the layout (the works around the camera),
 * not from the scroll, and every work gets a marker at its year on the 2006 → 2046 scale.
 */

/** The timeline's scale. */
export const TIMELINE = {
  from: 2006,
  to: 2046,
  /** The reading point: the visitor looks this many metres ahead of the camera. */
  readAheadM: 8,
  /** Markers closer than this fraction of the bar (about 6 px on a 520 px bar) are nudged apart. */
  minGap: 0.012,
} as const;

/** A work on the road: its distance along the road and its year. */
export interface YearAnchor {
  d: number;
  year: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The year at the reading point `d`, interpolated between the two works bracketing it. Before the first work it is
 * that work's year, past the last one the last work's year: the year never leaves the range of the works on the road.
 * Works must be in road order (the layout's order).
 */
export function yearAt(d: number, anchors: readonly YearAnchor[]): number {
  if (anchors.length === 0) return TIMELINE.from;
  const first = anchors[0];
  const last = anchors.at(-1) ?? first;
  if (d <= first.d) return first.year;
  if (d >= last.d) return last.year;
  const i = anchors.findIndex((a) => a.d > d);
  const a = anchors[i - 1];
  const b = anchors[i];
  return a.year + ((d - a.d) / (b.d - a.d)) * (b.year - a.year);
}

/** The year the HUD shows for a camera at distance `camD`: the year at its reading point, rounded down. */
export function readingYear(camD: number, anchors: readonly YearAnchor[]): number {
  return Math.floor(yearAt(camD + TIMELINE.readAheadM, anchors) + 1e-6);
}

/** Where a year sits on the bar, 0 at 2006 and 1 at 2046. */
export function yearFraction(year: number): number {
  return clamp01((year - TIMELINE.from) / (TIMELINE.to - TIMELINE.from));
}

/**
 * Marker positions (0–1) for years in road order: each at its year, nudged right just enough to keep `minGap` from the
 * previous one (two works of the same year sit side by side), and kept inside the bar.
 */
export function markerPositions(years: readonly number[], minGap: number = TIMELINE.minGap): number[] {
  const out: number[] = [];
  for (const year of years) {
    const at = yearFraction(year);
    const prev = out.at(-1);
    out.push(prev === undefined ? at : Math.max(at, prev + minGap));
  }
  // Pushed past the end: slide the tail back inside, keeping the gaps.
  for (let i = out.length - 1; i >= 0; i--) {
    const cap = i === out.length - 1 ? 1 : out[i + 1] - minGap;
    if (out[i] > cap) out[i] = cap;
  }
  return out;
}
