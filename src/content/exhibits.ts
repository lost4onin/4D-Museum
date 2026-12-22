import { MILESTONE_CATALOG } from '@/models/catalog.js';
import { cartelOf } from './cartels';
import type { Exhibit } from './types';

/** The team's own challenge, Prisme: the coda at the end of the road, alone under the spotlight; its cartel opens the detector. */
const FINAL: Partial<Exhibit> = { challenge: true, final: true };

/**
 * The collection, in the order of `src/models/index.js` (the layout sorts it by year): each milestone's year and
 * procedural 3D model, with its full cartel from `cartels.ts`.
 */
export const EXHIBITS: Exhibit[] = MILESTONE_CATALOG.map((m) => {
  const cartel = cartelOf(m.id);
  if (!cartel) throw new Error(`Cartel manquant pour ${m.id}`);
  return {
    id: m.id,
    year: m.year,
    kind: 'model',
    model: m.id,
    ...cartel,
    future: m.year > 2026,
    ...(m.isInteractiveChallenge === true ? FINAL : {}),
  };
});
