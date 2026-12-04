import { describe, expect, it } from 'vitest';
import { DEMOS } from './truthDemos';

describe('detector demos', () => {
  it('offers one reliable, one misleading and one hard-to-check example', () => {
    expect(DEMOS.map((d) => [d.label, d.band])).toEqual([
      ['Fiable', 'fiable'],
      ['Trompeur', 'trompeur'],
      ['Difficile à vérifier', 'incertain'],
    ]);
  });

  it('scores each demo as the weighted sum of its criteria, the misleading one at 25 like the design', () => {
    for (const d of DEMOS) {
      const sum = Math.round(d.result.criteria.reduce((s, c) => s + c.weight * c.score, 0));
      expect(d.result.score).toBe(sum);
      expect(d.result.criteria.reduce((s, c) => s + c.weight, 0)).toBeCloseTo(1);
    }
    expect(DEMOS[1].result.score).toBe(25);
  });

  it('points every quote at its exact place in the demo text', () => {
    for (const d of DEMOS) {
      for (const c of d.result.criteria) for (const e of c.evidence) expect(d.text.slice(e.start, e.end)).toBe(e.quote);
    }
  });
});
