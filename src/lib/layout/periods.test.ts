import { describe, expect, it } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { byPeriod, KIND_LABEL, PERIODS, withCoda } from './periods';

describe('byPeriod', () => {
  it('splits 2006–2046 into four rooms with the artboard names', () => {
    expect(PERIODS.map((p) => `${p.from}-${p.to} ${p.name}`)).toEqual([
      '2006-2015 LES DÉBUTS',
      '2016-2025 LE GRAND VIRAGE',
      '2026-2035 DEMAIN',
      '2036-2046 VERS 2046',
    ]);
  });

  it('puts every exhibit in exactly one period, in time order', () => {
    const groups = byPeriod(EXHIBITS);
    const all = groups.flatMap((g) => g.exhibits);
    expect(all).toHaveLength(EXHIBITS.length);
    for (const { period, exhibits } of groups) {
      for (const e of exhibits) expect(e.year >= period.from && e.year <= period.to).toBe(true);
      expect(exhibits.map((e) => e.year)).toEqual([...exhibits.map((e) => e.year)].sort((a, b) => a - b));
    }
  });

  it('keeps empty periods so the layout never shifts', () => {
    expect(byPeriod([]).map((g) => g.exhibits)).toEqual([[], [], [], []]);
  });

  it('names each kind of item in French', () => {
    expect(KIND_LABEL).toEqual({
      sculpture: 'Sculpture',
      painting: 'Tableau',
      gem: 'Gemme',
      logo: 'Emblème',
      lens: 'Objet',
      model: 'Modèle 3D',
    });
  });

  it('sets the final work apart as the coda, after the four periods', () => {
    const { periods, coda } = withCoda(EXHIBITS);
    expect(coda.map((e) => e.id)).toEqual(['2026-prisme-ia']);
    expect(periods).toHaveLength(4);
    expect(periods.flatMap((g) => g.exhibits)).toHaveLength(EXHIBITS.length - 1);
    expect(periods.flatMap((g) => g.exhibits).some((e) => e.final)).toBe(false);
  });
});
