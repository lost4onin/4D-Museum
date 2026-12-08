import { describe, expect, it } from 'vitest';
import { markerPositions, readingYear, TIMELINE, yearAt, yearFraction } from './timeline';

const ROAD = [
  { d: 4.6, year: 2007 },
  { d: 7.2, year: 2012 },
  { d: 9.8, year: 2015 },
  { d: 43.6, year: 2045 },
];

describe('yearAt', () => {
  it('interpolates between the works bracketing the point', () => {
    expect(yearAt(4.6, ROAD)).toBe(2007);
    expect(yearAt(5.9, ROAD)).toBeCloseTo(2009.5);
    expect(yearAt(9.8, ROAD)).toBe(2015);
  });

  it('stays within the works at both ends', () => {
    expect(yearAt(-3, ROAD)).toBe(2007);
    expect(yearAt(60, ROAD)).toBe(2045);
  });

  it('falls back to the start of the scale with no works', () => {
    expect(yearAt(10, [])).toBe(TIMELINE.from);
  });

  it('works with a single work', () => {
    expect(yearAt(0, [{ d: 5, year: 2020 }])).toBe(2020);
    expect(yearAt(9, [{ d: 5, year: 2020 }])).toBe(2020);
  });
});

describe('readingYear', () => {
  it('reads the year a few metres ahead of the camera', () => {
    expect(readingYear(4.6 - TIMELINE.readAheadM, ROAD)).toBe(2007);
    expect(readingYear(9.8 - TIMELINE.readAheadM, ROAD)).toBe(2015);
  });

  it('only shows a year once it is reached', () => {
    expect(readingYear(7.1 - TIMELINE.readAheadM, ROAD)).toBe(2011);
  });

  it('never decreases as the camera walks forward', () => {
    let last = 0;
    for (let d = -5; d < 50; d += 0.25) {
      const y = readingYear(d, ROAD);
      expect(y).toBeGreaterThanOrEqual(last);
      last = y;
    }
  });
});

describe('yearFraction', () => {
  it('maps 2006 → 2046 onto 0 → 1 and clamps', () => {
    expect(yearFraction(2006)).toBe(0);
    expect(yearFraction(2026)).toBe(0.5);
    expect(yearFraction(2046)).toBe(1);
    expect(yearFraction(1990)).toBe(0);
    expect(yearFraction(2100)).toBe(1);
  });
});

describe('markerPositions', () => {
  it('puts each work at its year', () => {
    expect(markerPositions([2006, 2026, 2046])).toEqual([0, 0.5, 1]);
  });

  it('sets two works of the same year side by side', () => {
    const [a, b] = markerPositions([2012, 2012], 0.01);
    expect(a).toBeCloseTo(0.15);
    expect(b).toBeCloseTo(0.16);
  });

  it('keeps the tail inside the bar', () => {
    const out = markerPositions([2045, 2046, 2046], 0.02);
    expect(out[2]).toBe(1);
    expect(out[1]).toBeCloseTo(0.98);
    expect(out[0]).toBeCloseTo(0.96);
  });

  it('handles no works', () => {
    expect(markerPositions([])).toEqual([]);
  });
});
