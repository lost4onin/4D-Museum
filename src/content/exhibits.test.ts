import { describe, expect, it } from 'vitest';
import { EXHIBITS } from './exhibits';

describe('EXHIBITS', () => {
  it('has 13 exhibits between 2006 and 2046 with unique ids', () => {
    expect(EXHIBITS).toHaveLength(13);
    for (const e of EXHIBITS) {
      expect(e.year).toBeGreaterThanOrEqual(2006);
      expect(e.year).toBeLessThanOrEqual(2046);
    }
    expect(new Set(EXHIBITS.map((e) => e.id)).size).toBe(EXHIBITS.length);
  });

  it('has exactly one lens, the 2046 truth detector', () => {
    const lenses = EXHIBITS.filter((e) => e.kind === 'lens');
    expect(lenses).toHaveLength(1);
    expect(lenses[0]).toMatchObject({ year: 2046, title: 'Détecteur de vérité' });
  });

  it('marks exhibits after 2026 as future', () => {
    for (const e of EXHIBITS) expect(e.future).toBe(e.year > 2026);
  });

  it('carries the full Accord de Paris cartel', () => {
    const paris = EXHIBITS.find((e) => e.id === 'accord-de-paris');
    expect(paris).toMatchObject({
      year: 2015,
      kind: 'painting',
      where: 'Paris, COP21',
      who: 'Les 196 parties à la convention climat',
      sources: ['unfccc.int, Accord de Paris (2015)'],
    });
    expect(paris?.story).toMatch(/^Le 12 décembre 2015, à Paris/);
  });

  it('gives every painting a canvas variant', () => {
    for (const e of EXHIBITS.filter((x) => x.kind === 'painting')) expect(e.canvas).toMatch(/^[ABC]$/);
  });
});
