import { describe, expect, it } from 'vitest';
import { CASES, HOLDOUT, scoreRun } from './cases';

describe('evaluation set', () => {
  it('labels every text once, with no overlap between tuning and held-out texts', () => {
    const ids = [...CASES, ...HOLDOUT].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CASES).toHaveLength(20);
    expect(HOLDOUT).toHaveLength(8);
  });

  it('counts exact answers, answers one band off, and the confusion pairs', () => {
    const s = scoreRun([
      { id: 'a', expected: 'trompeur', got: 'trompeur' },
      { id: 'b', expected: 'trompeur', got: 'douteux' },
      { id: 'c', expected: 'fiable', got: 'trompeur' },
      { id: 'd', expected: 'incertain', got: 'fiable' },
    ]);
    expect(s).toMatchObject({ total: 4, exact: 1, near: 2, accuracy: 0.25, nearAccuracy: 0.5 });
    expect(s.confusion).toEqual({ 'trompeur→trompeur': 1, 'trompeur→douteux': 1, 'fiable→trompeur': 1, 'incertain→fiable': 1 });
  });
});
