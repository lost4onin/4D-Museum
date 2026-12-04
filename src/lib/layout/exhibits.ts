import type { Exhibit } from '@/content/types';
import { SCENE } from '../scene/config';

export interface PlacedExhibit {
  exhibit: Exhibit;
  /** Lateral position: −4.6 (left), +4.6 (right) or 0 for the final lens. */
  x: number;
  /** Distance along the road. */
  d: number;
  side: -1 | 0 | 1;
}

const { baseYear, firstD, metresPerYear, pillarX, finalD } = SCENE.exhibits;

/**
 * One metre per year from 4.6 m, sides alternating from the left; the lens closes the road at 48 m.
 * Exhibits of the same year are ordered by id, so the layout never depends on the input order.
 */
export function layoutExhibits(list: readonly Exhibit[]): PlacedExhibit[] {
  const sorted = [...list].sort((a, b) => a.year - b.year || a.id.localeCompare(b.id));
  const placed: PlacedExhibit[] = [];
  const finals: PlacedExhibit[] = [];
  let index = 0;
  for (const exhibit of sorted) {
    if (exhibit.kind === 'lens') {
      finals.push({ exhibit, x: 0, d: finalD, side: 0 });
      continue;
    }
    const side = index % 2 === 0 ? -1 : 1;
    index += 1;
    placed.push({ exhibit, x: side * pillarX, d: firstD + (exhibit.year - baseYear) * metresPerYear, side });
  }
  return [...placed, ...finals];
}
