import { describe, expect, it } from 'vitest';
import { MUSEUM_MILESTONES } from '@/models';
import { CARTELS } from './cartels';
import { EXHIBITS } from './exhibits';

describe('EXHIBITS', () => {
  it('has the 16 milestones, between 2006 and 2046, with unique ids', () => {
    expect(EXHIBITS).toHaveLength(16);
    for (const e of EXHIBITS) {
      expect(e.year).toBeGreaterThanOrEqual(2006);
      expect(e.year).toBeLessThanOrEqual(2046);
    }
    expect(new Set(EXHIBITS.map((e) => e.id)).size).toBe(EXHIBITS.length);
  });

  it('takes each milestone’s year and model from src/models, and its text from the cartels', () => {
    MUSEUM_MILESTONES.forEach((m, i) => {
      const cartel = CARTELS[m.id as keyof typeof CARTELS];
      expect(EXHIBITS[i]).toMatchObject({ id: m.id, year: m.year, kind: 'model', model: m.id, ...cartel });
      expect(m.title).toBe(cartel.title);
      expect(m.description).toBe(cartel.summary);
    });
  });

  it('flags the team’s own challenge, Prisme', () => {
    expect(EXHIBITS.filter((e) => e.challenge).map((e) => e.id)).toEqual(['2026-prisme-ia']);
  });

  it('ends the road with Prisme alone, and no separate lens', () => {
    expect(EXHIBITS.filter((e) => e.final).map((e) => e.id)).toEqual(['2026-prisme-ia']);
    expect(EXHIBITS.some((e) => e.kind === 'lens')).toBe(false);
  });

  it('marks exhibits after 2026 as future', () => {
    for (const e of EXHIBITS) expect(e.future).toBe(e.year > 2026);
  });
});
