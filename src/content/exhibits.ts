import type { Exhibit } from './types';

/**
 * Placeholder collection (copy from the VisiteAccessible and ExhibitPanel artboards in
 * ../musee-design-reference/, outside the repo). The final texts and GLB models replace these during the night.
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

const futur = (text: string) => `Souvenir du futur : ${text}`;

export const EXHIBITS: Exhibit[] = [
  seed({
    id: 'mise-en-service-du-lhc',
    year: 2008,
    kind: 'painting',
    canvas: 'C',
    title: 'Mise en service du LHC',
    summary: 'Le plus grand accélérateur de particules au monde démarre au CERN, près de Genève.',
    where: 'CERN, Genève',
    who: 'Des milliers de physiciens',
  }),
  seed({
    id: 'premier-genome-synthetique',
    year: 2010,
    kind: 'gem',
    title: 'Premier génome synthétique',
    summary: 'Une bactérie fonctionne avec un génome entièrement synthétisé en laboratoire.',
  }),
  seed({
    id: 'crispr-cas9',
    year: 2012,
    kind: 'sculpture',
    title: 'CRISPR-Cas9',
    summary: 'Emmanuelle Charpentier et Jennifer Doudna décrivent des « ciseaux » capables de modifier l’ADN.',
  }),
  seed({
    id: 'accord-de-paris',
    year: 2015,
    kind: 'painting',
    canvas: 'A',
    title: 'Accord de Paris',
    summary: '196 parties s’accordent pour contenir le réchauffement nettement sous 2 °C.',
    where: 'Paris, COP21',
    who: 'Les 196 parties à la convention climat',
    story:
      'Le 12 décembre 2015, à Paris, 196 parties adoptent un accord commun : contenir le réchauffement nettement sous 2 °C, et poursuivre l’effort pour 1,5 °C. Chaque pays fixe sa propre trajectoire, revue tous les cinq ans.',
    whyItMatters:
      'Pour la première fois, presque tous les pays partagent un même objectif chiffré. C’est la boussole des transitions exposées dans les salles suivantes.',
    sources: ['unfccc.int, Accord de Paris (2015)'],
  }),
  seed({
    id: 'eolien-en-mer-flottant',
    year: 2017,
    kind: 'sculpture',
    title: 'Éolien en mer flottant',
    summary: 'Le premier parc éolien flottant commercial entre en service au large de l’Écosse.',
  }),
  seed({
    id: 'le-solaire-electricite-la-moins-chere',
    year: 2020,
    kind: 'gem',
    title: 'Le solaire, électricité la moins chère',
    summary: 'Pour les meilleurs projets, le solaire devient la source d’électricité la moins chère jamais vue.',
  }),
  seed({
    id: 'fusion-gain-net-d-energie',
    year: 2022,
    kind: 'logo',
    title: 'Fusion : gain net d’énergie',
    summary: 'Une réaction de fusion libère plus d’énergie que celle apportée par les lasers.',
  }),
  seed({
    id: 'alphafold-prix-nobel',
    year: 2024,
    kind: 'painting',
    canvas: 'B',
    title: 'AlphaFold, prix Nobel',
    summary: 'Le Nobel de chimie récompense la prédiction par IA de la forme des protéines.',
  }),
  seed({
    id: 'paludisme-elimine-au-sahel',
    year: 2029,
    kind: 'sculpture',
    title: 'Paludisme éliminé au Sahel',
    summary: futur('plus aucun cas local pendant trois ans dans toute la région.'),
  }),
  seed({
    id: 'reseau-electrique-100-renouvelable',
    year: 2033,
    kind: 'logo',
    title: 'Réseau électrique 100 % renouvelable',
    summary: futur('un réseau continental tourne une année entière sans fossile.'),
  }),
  seed({
    id: 'premier-habitat-lunaire-permanent',
    year: 2038,
    kind: 'painting',
    canvas: 'C',
    title: 'Premier habitat lunaire permanent',
    summary: futur('une équipe internationale vit sur la Lune toute l’année.'),
  }),
  seed({
    id: 'internet-pour-toute-l-humanite',
    year: 2042,
    kind: 'gem',
    title: 'Internet pour toute l’humanité',
    summary: futur('chaque être humain a accès à un Internet libre et abordable.'),
  }),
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
