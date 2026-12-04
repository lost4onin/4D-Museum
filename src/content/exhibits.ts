import { MUSEUM_MILESTONES } from '@/models';
import type { Exhibit } from './types';

/**
 * The collection: the 16 milestones of `src/models/index.js` (texts and procedural 3D models), then the truth
 * detector, the final lens under the spotlight at the end of the road.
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

const MILESTONES: Exhibit[] = MUSEUM_MILESTONES.map((m) =>
  seed({
    id: m.id,
    year: m.year,
    kind: 'model',
    model: m.id,
    title: m.title,
    summary: m.description,
    story: m.description,
    challenge: m.isInteractiveChallenge === true,
  }),
);

export const EXHIBITS: Exhibit[] = [
  ...MILESTONES,
  seed({
    id: 'detecteur-de-verite',
    year: 2046,
    kind: 'lens',
    title: 'Détecteur de vérité',
    summary: 'La dernière œuvre : collez un texte, obtenez un score de fiabilité expliqué.',
    where: 'Au bout de l’allée, sous le projecteur',
    who: 'Vous, avec une IA qui montre ses calculs',
    story:
      'En 2046, la plupart des textes en ligne sont écrits par des machines. Ce détecteur ne dit pas « vrai » ou « faux » : il note la fiabilité d’un texte de 0 à 100, critère par critère, et montre les passages qui ont pesé.',
    whyItMatters:
      'Savoir douter, vérifier et remonter à la source est devenu une compétence de base. La dernière œuvre du musée ne se regarde pas : elle s’utilise.',
  }),
];
