import type { Exhibit } from '@/content/types';
import { SCENE } from '../scene/config';

export interface PlacedExhibit {
  exhibit: Exhibit;
  /** Lateral position: +4.6 (right), −4.6 (left) or 0 for the final item. */
  x: number;
  /** Distance along the road. */
  d: number;
  side: -1 | 0 | 1;
}

const { firstD, lastD, pillarX, finalD } = SCENE.exhibits;

/** The item that closes the road under the spotlight: the lens, or the work flagged `final`. */
export const isFinal = (e: Exhibit) => e.kind === 'lens' || e.final === true;

/**
 * The works in time order, evenly spaced from 4.6 m to 43.6 m and alternating sides: the first on the right, the next
 * a step further on the left, and so on. The final item closes the road at 48 m on the centre line.
 * Exhibits of the same year are ordered by id, so the layout never depends on the input order.
 */
export function layoutExhibits(list: readonly Exhibit[]): PlacedExhibit[] {
  const sorted = [...list].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  const sides = sorted.filter((e) => !isFinal(e));
  const step = sides.length > 1 ? (lastD - firstD) / (sides.length - 1) : 0;
  const placed = sides.map((exhibit, i): PlacedExhibit => {
    const side = i % 2 === 0 ? 1 : -1;
    return { exhibit, x: side * pillarX, d: firstD + i * step, side };
  });
  const finals = sorted.filter(isFinal).map((exhibit): PlacedExhibit => ({ exhibit, x: 0, d: finalD, side: 0 }));
  return [...placed, ...finals];
}
