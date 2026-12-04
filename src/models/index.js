/**
 * Catalogue ordonné des 16 jalons du musée (page-road).
 *
 * Chaque entrée : { id, year, era, title, description, createModel }
 * - id          : identifiant stable (= nom du fichier du modèle)
 * - year        : année du jalon (nombre)
 * - era         : 'past' (déjà advenu), 'present' (2026, création de l'équipe)
 *                 ou 'future' (prospective)
 * - isInteractiveChallenge : (optionnel) true pour le jalon du défi de l'équipe
 * - createModel : fabrique du modèle 3D statique → THREE.Group
 *                 (~2 × 2 × 2, centré en X/Z, base à Y = 0, avant vers +Z)
 */
import { createModel as createSmartphone } from './2007-smartphone.js';
import { createModel as createHiggsIA } from './2012-higgs-ia.js';
import { createModel as createCrispr } from './2012-crispr.js';
import { createModel as createOddClimat } from './2015-odd-climat.js';
import { createModel as createTrouNoir } from './2019-trou-noir.js';
import { createModel as createArnm } from './2020-arnm.js';
import { createModel as createJamesWebb } from './2022-james-webb.js';
import { createModel as createFusee } from './2024-fusee.js';
import { createModel as createPrismeIA } from './2026-prisme-ia.js';
import { createModel as createEvtol } from './2029-evtol.js';
import { createModel as createVilleEponge } from './2030-ville-eponge.js';
import { createModel as createQuantiqueAdn } from './2033-quantique-adn.js';
import { createModel as createTraducteur } from './2036-traducteur.js';
import { createModel as createFusion } from './2039-fusion.js';
import { createModel as createBioImpression } from './2042-bio-impression.js';
import { createModel as createTextile } from './2045-textile.js';

export const MUSEUM_MILESTONES = [
  {
    id: '2007-smartphone',
    year: 2007,
    era: 'past',
    title: "L'ordinateur de poche tactile",
    description: "En fusionnant téléphone, appareil photo et accès permanent au Web sur un écran multipoint, l'humanité a mis l'intégralité des connaissances mondiales dans la poche de milliards d'individus.",
    createModel: createSmartphone,
  },
  {
    id: '2012-higgs-ia',
    year: 2012,
    era: 'past',
    title: "Le Boson de Higgs et l'éveil du Deep Learning",
    description: "Double révolution : au CERN, la découverte de la particule de Dieu confirme notre compréhension de la matière, tandis qu'en informatique, les réseaux de neurones profonds ouvrent l'ère de l'intelligence artificielle moderne.",
    createModel: createHiggsIA,
  },
  {
    id: '2012-crispr',
    year: 2012,
    era: 'past',
    title: 'CRISPR-Cas9 : Les ciseaux génétiques',
    description: "Inspirés par le système immunitaire des bactéries, des chercheurs découvrent comment éditer l'ADN avec une précision chirurgicale, ouvrant la voie à la guérison de maladies génétiques autrefois incurables.",
    createModel: createCrispr,
  },
  {
    id: '2015-odd-climat',
    year: 2015,
    era: 'past',
    title: "L'Accord de Paris et les 17 ODD",
    description: "Pour la première fois, 196 nations adoptent un cadre commun pour limiter le réchauffement climatique et fixer les Objectifs de Développement Durable, déclenchant l'essor industriel du solaire et de l'éolien.",
    createModel: createOddClimat,
  },
  {
    id: '2019-trou-noir',
    year: 2019,
    era: 'past',
    title: "La première photographie d'un trou noir",
    description: "Grâce à un réseau de télescopes répartis sur toute la planète et à des algorithmes de calcul distribué, l'humanité capture l'image de l'ombre du trou noir M87*, prouvant la puissance de la coopération scientifique mondiale.",
    createModel: createTrouNoir,
  },
  {
    id: '2020-arnm',
    year: 2020,
    era: 'past',
    title: 'Les vaccins à ARN messager',
    description: "Aboutissement de trente ans de recherche fondamentale, cette technologie permet de concevoir des vaccins en quelques mois face à une pandémie mondiale, révolutionnant l'immunologie.",
    createModel: createArnm,
  },
  {
    id: '2022-james-webb',
    year: 2022,
    era: 'past',
    title: "Le télescope James Webb & l'IA générative",
    description: "Tandis que l'humanité observe les toutes premières galaxies formées après le Big Bang, l'intelligence artificielle générative devient accessible à tous, transformant notre façon de coder, d'écrire et de créer.",
    createModel: createJamesWebb,
  },
  {
    id: '2024-fusee',
    year: 2024,
    era: 'past',
    title: 'Les fusées orbitales réutilisables rattrapées en vol',
    description: "Le transport spatial cesse d'être à usage unique : des lanceurs géants reviennent se poser directement sur leur tour de lancement, rendant possible le retour durable sur la Lune et la préparation des missions vers Mars.",
    createModel: createFusee,
  },
  {
    id: '2026-prisme-ia',
    year: 2026,
    era: 'present',
    isInteractiveChallenge: true,
    title: "Prisme-26 : L'Investigateur IA (Exploit de l'équipe)",
    description: "Conçu en 2026 lors de la 20e édition de la Nuit de l'Info, cet investigateur hybride allie analyse sémantique par IA et scoring mathématique multicritère. Face à la saturation de l'information, il décortique chaque texte pour en mesurer la fiabilité, expliquer ses indices et isoler ce qui reste incertain, redonnant à chacun le pouvoir de l'esprit critique.",
    createModel: createPrismeIA,
  },
  {
    id: '2029-evtol',
    year: 2029,
    era: 'future',
    title: 'Les premiers corridors de voitures volantes (eVTOL)',
    description: 'Les embouteillages appartiennent au passé : des taxis aériens électriques, silencieux et autonomes relient les hubs urbains sur des autoroutes invisibles gérées par ordinateur.',
    createModel: createEvtol,
  },
  {
    id: '2030-ville-eponge',
    year: 2030,
    era: 'future',
    title: 'Le Bilan des ODD et les Villes-Éponges',
    description: 'Pour valider les Objectifs de Développement Durable, les métropoles se transforment : béton perméable végétalisé, façades captant le CO2 et fermes verticales autonomes nourrissent les quartiers en circuit court.',
    createModel: createVilleEponge,
  },
  {
    id: '2033-quantique-adn',
    year: 2033,
    era: 'future',
    title: "L'ordinateur quantique et le stockage sur ADN",
    description: "Les datacenters énergivores sont remplacés par des processeurs quantiques à température ambiante et des capsules d'ADN synthétique capables de stocker l'intégralité des archives mondiales dans un volume grand comme un dé à coudre.",
    createModel: createQuantiqueAdn,
  },
  {
    id: '2036-traducteur',
    year: 2036,
    era: 'future',
    title: 'Le traducteur neuronal universel instantané',
    description: "Grâce à une simple oreillette à conduction osseuse couplée à une IA embarquée, chaque humain parle sa langue maternelle et entend son interlocuteur dans la sienne, avec sa propre intonation, abolissant les frontières culturelles.",
    createModel: createTraducteur,
  },
  {
    id: '2039-fusion',
    year: 2039,
    era: 'future',
    title: 'Le premier réacteur à fusion nucléaire commercial',
    description: "L'humanité maîtrise enfin l'énergie des étoiles sur Terre. Propre, sûre et quasi illimitée, la fusion alimente les usines de dessalement d'eau de mer et rend l'énergie abondante.",
    createModel: createFusion,
  },
  {
    id: '2042-bio-impression',
    year: 2042,
    era: 'future',
    title: "La bio-impression d'organes sur mesure",
    description: 'Les listes d\'attente pour les greffes disparaissent : des imprimantes 3D biologiques fabriquent des cœurs, des foies et des tissus à partir des propres cellules souches du patient, éliminant tout risque de rejet.',
    createModel: createBioImpression,
  },
  {
    id: '2045-textile',
    year: 2045,
    era: 'future',
    title: 'Le textile thermo-cinétique (Concours Lépine du Siècle)',
    description: 'Ce tissu intelligent convertit la chaleur corporelle et le mouvement de la marche en électricité pour alimenter nos appareils, tout en régulant la température du corps par temps de canicule ou de grand froid.',
    createModel: createTextile,
  },
];
