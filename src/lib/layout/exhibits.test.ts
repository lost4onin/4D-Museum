import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { layoutExhibits } from './exhibits';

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
  it('places exhibits by year, alternating sides from the left', () => {
    const placed = layoutExhibits(EXHIBITS);
    expect(placed[0]).toMatchObject({ d: 5.6, x: -4.6, side: -1 });
    expect(placed[0].exhibit.id).toBe('2007-smartphone');
    expect(placed[1]).toMatchObject({ d: 10.6, x: 4.6, side: 1 });
  });

  it('puts the lens on the centre line at 48 m', () => {
    expect(layoutExhibits(EXHIBITS).at(-1)).toMatchObject({ d: 48, x: 0, side: 0 });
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

  it('keeps alternating sides when two exhibits share a year', () => {
    const placed = layoutExhibits([stub('a', 2010), stub('b', 2010), stub('c', 2012)]);
    expect(placed.map((p) => p.side)).toEqual([-1, 1, -1]);
    expect(placed[0].d).toBe(placed[1].d);
  });

  it('does not count the lens in the side alternation', () => {
    const placed = layoutExhibits([stub('a', 2010), stub('l', 2046, 'lens'), stub('b', 2012)]);
    expect(placed.map((p) => [p.exhibit.id, p.side])).toEqual([
      ['a', -1],
      ['b', 1],
      ['l', 0],
    ]);
  });
});
