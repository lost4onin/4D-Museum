import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { isFinal, layoutExhibits } from './exhibits';

const stub = (id: string, year: number, kind: Exhibit['kind'] = 'gem'): Exhibit => ({
  id,
  year,
  kind,
  title: id,
  summary: '',
  where: '',
  who: '',
  story: '',
  whyItMatters: '',
  future: year > 2026,
});

describe('layoutExhibits', () => {
  it('starts on the right, then alternates one step further each time', () => {
    const placed = layoutExhibits(EXHIBITS);
    expect(placed[0]).toMatchObject({ d: 4.6, x: 4.6, side: 1 });
    expect(placed[0].exhibit.id).toBe('2007-smartphone');
    expect(placed[1]).toMatchObject({ x: -4.6, side: -1 });
    expect(placed[2]).toMatchObject({ x: 4.6, side: 1 });
  });

  it('spaces the side works evenly from 4.6 m to 43.6 m', () => {
    const sides = layoutExhibits(EXHIBITS).filter((p) => p.side !== 0);
    expect(sides).toHaveLength(15);
    const gaps = sides.slice(1).map((p, i) => p.d - sides[i].d);
    for (const gap of gaps) expect(gap).toBeCloseTo(39 / 14, 6);
    expect(sides.at(-1)?.d).toBeCloseTo(43.6, 6);
  });

  it('closes the road with Prisme-26 on the centre line at 48 m', () => {
    const last = layoutExhibits(EXHIBITS).at(-1);
    expect(last).toMatchObject({ d: 48, x: 0, side: 0 });
    expect(last?.exhibit.id).toBe('2026-prisme-ia');
  });

  it('sorts by year whatever the input order', () => {
    const forward = layoutExhibits(EXHIBITS).map((p) => p.exhibit.id);
    const reversed = layoutExhibits([...EXHIBITS].reverse()).map((p) => p.exhibit.id);
    expect(reversed).toEqual(forward);
  });

  it('orders exhibits of the same year by id', () => {
    const ids = (list: Exhibit[]) => layoutExhibits(list).map((p) => p.exhibit.id);
    expect(ids([stub('b', 2012), stub('a', 2012)])).toEqual(['a', 'b']);
    expect(ids([stub('a', 2012), stub('b', 2012)])).toEqual(['a', 'b']);
  });

  it('never puts two works at the same distance', () => {
    const placed = layoutExhibits([stub('a', 2010), stub('b', 2010), stub('c', 2012)]);
    expect(placed.map((p) => p.side)).toEqual([1, -1, 1]);
    expect(placed.map((p) => p.d)).toEqual([4.6, 24.1, 43.6]);
  });

  it('puts a single side work at the start', () => {
    expect(layoutExhibits([stub('a', 2010)])[0]).toMatchObject({ d: 4.6, side: 1 });
  });

  it('keeps the final items out of the side alternation', () => {
    const final = { ...stub('f', 2026), final: true };
    const placed = layoutExhibits([stub('a', 2010), stub('l', 2046, 'lens'), final, stub('b', 2030)]);
    expect(placed.map((p) => [p.exhibit.id, p.side])).toEqual([
      ['a', 1],
      ['b', -1],
      ['f', 0],
      ['l', 0],
    ]);
  });
});

describe('isFinal', () => {
  it('is true for the lens and for a work flagged final', () => {
    expect(isFinal(stub('l', 2046, 'lens'))).toBe(true);
    expect(isFinal({ ...stub('f', 2026), final: true })).toBe(true);
    expect(isFinal(stub('a', 2010))).toBe(false);
  });
});
