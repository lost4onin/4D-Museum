import { describe, expect, it } from 'vitest';
import { MUSEUM_MILESTONES } from '@/models';
import { EXHIBITS } from './exhibits';

describe('EXHIBITS', () => {
  it('has the 16 milestones and the final detector, between 2006 and 2046, with unique ids', () => {
    expect(EXHIBITS).toHaveLength(17);
    for (const e of EXHIBITS) {
      expect(e.year).toBeGreaterThanOrEqual(2006);
      expect(e.year).toBeLessThanOrEqual(2046);
    }
    expect(new Set(EXHIBITS.map((e) => e.id)).size).toBe(EXHIBITS.length);
  });

  it('takes each milestone’s text and model from src/models', () => {
    MUSEUM_MILESTONES.forEach((m, i) => {
      expect(EXHIBITS[i]).toMatchObject({
        id: m.id,
        year: m.year,
        kind: 'model',
        model: m.id,
        title: m.title,
        summary: m.description,
        story: m.description,
      });
    });
  });

  it('flags the team’s own challenge, Prisme-26', () => {
    expect(EXHIBITS.filter((e) => e.challenge).map((e) => e.id)).toEqual(['2026-prisme-ia']);
  });

  it('has exactly one lens, the 2046 truth detector', () => {
    const lenses = EXHIBITS.filter((e) => e.kind === 'lens');
    expect(lenses).toHaveLength(1);
    expect(lenses[0]).toMatchObject({ year: 2046, title: 'Détecteur de vérité' });
  });

  it('marks exhibits after 2026 as future', () => {
    for (const e of EXHIBITS) expect(e.future).toBe(e.year > 2026);
  });
});
