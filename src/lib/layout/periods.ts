import type { Exhibit, ExhibitKind } from '@/content/types';

/** The museum's four rooms in time, as the accessible visit and the museum map group them. */
export const PERIODS = [
  { from: 2006, to: 2015, name: 'LES DÉBUTS' },
  { from: 2016, to: 2025, name: 'LE GRAND VIRAGE' },
  { from: 2026, to: 2035, name: 'DEMAIN' },
  { from: 2036, to: 2046, name: 'VERS 2046' },
] as const;

export type Period = (typeof PERIODS)[number];

/** Exhibits in time order, grouped by period; empty periods are kept so the layout never shifts. */
export function byPeriod(list: readonly Exhibit[]): { period: Period; exhibits: Exhibit[] }[] {
  const sorted = [...list].sort((a, b) => a.year - b.year);
  return PERIODS.map((period) => ({
    period,
    exhibits: sorted.filter((e) => e.year >= period.from && e.year <= period.to),
  }));
}

/**
 * The timeline without its coda: the final work (Prisme, 2026 → 2046) closes the visit after 2045, so the list shows
 * it last, apart from the periods, instead of between 2024 and 2029.
 */
export function withCoda(list: readonly Exhibit[]): { periods: ReturnType<typeof byPeriod>; coda: Exhibit[] } {
  return { periods: byPeriod(list.filter((e) => !e.final)), coda: list.filter((e) => e.final) };
}

/** French name of each kind of item, as the cartels print it. */
export const KIND_LABEL: Record<ExhibitKind, string> = {
  sculpture: 'Sculpture',
  painting: 'Tableau',
  gem: 'Gemme',
  logo: 'Emblème',
  lens: 'Objet',
  model: 'Modèle 3D',
};
