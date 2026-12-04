import { MUSEUM_MILESTONES } from '@/models';
import type { Exhibit } from './types';

/**
 * The collection: the 16 milestones of `src/models/index.js`, with their texts and procedural 3D models.
 */
type Seed = Pick<Exhibit, 'id' | 'year' | 'kind' | 'title' | 'summary'> & Partial<Exhibit>;

const seed = (e: Seed): Exhibit => ({
  where: '',
  who: '',
  story: '',
  whyItMatters: '',
  ...e,
  future: e.year > 2026,
});

/**
 * Prisme-26, the team's own challenge, is the last work: alone under the spotlight at the end of the road, and its
 * cartel opens the truth detector.
 */
const FINAL: Partial<Exhibit> = {
  challenge: true,
  final: true,
  where: 'Au bout de l’allée, sous le projecteur',
  whyItMatters:
    'Savoir douter, vérifier et remonter à la source est devenu une compétence de base. La dernière œuvre du musée ne se regarde pas : elle s’utilise.',
};

/** The collection, in the order of `index.js`; the layout sorts it by year. */
export const EXHIBITS: Exhibit[] = MUSEUM_MILESTONES.map((m) => {
  const challenge = m.isInteractiveChallenge === true;
  return seed({
    id: m.id,
    year: m.year,
    kind: 'model',
    model: m.id,
    title: m.title,
    summary: m.description,
    story: m.description,
    ...(challenge ? FINAL : {}),
  });
});
