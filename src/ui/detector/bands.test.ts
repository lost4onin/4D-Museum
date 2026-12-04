import { describe, expect, it } from 'vitest';
import { BAND, bandOfScore } from './bands';

describe('bands', () => {
  it('reads a sub-score as a band: 0–34 trompeur, 35–59 douteux, 60–100 fiable', () => {
    expect([0, 34, 35, 59, 60, 100].map(bandOfScore)).toEqual(['trompeur', 'trompeur', 'douteux', 'douteux', 'fiable', 'fiable']);
  });

  it('gives every band an icon and a word, never colour alone', () => {
    for (const b of Object.values(BAND)) {
      expect(b.label).toMatch(/\w/);
      expect(b.icon).toBeTruthy();
    }
    expect(BAND.incertain.label).toBe('Incertain');
  });
});
