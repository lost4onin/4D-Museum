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
    title: "Le smartphone tactile",
    description: "Un téléphone, un appareil photo et le Web réunis sous un écran qu’on pilote du doigt.",
    createModel: createSmartphone,
  },
  {
    id: '2012-higgs-ia',
    year: 2012,
    era: 'past',
    title: "La découverte du boson de Higgs",
    description: "Le CERN trouve la particule qui manquait pour expliquer la masse de la matière.",
    createModel: createHiggsIA,
  },
  {
    id: '2012-crispr',
    year: 2012,
    era: 'past',
    title: "CRISPR-Cas9 : les ciseaux génétiques",
    description: "Un outil emprunté aux défenses des bactéries permet de modifier l’ADN avec précision.",
    createModel: createCrispr,
  },
  {
    id: '2015-odd-climat',
    year: 2015,
    era: 'past',
    title: "L’accord de Paris sur le climat",
    description: "Pour la première fois, presque tous les pays du monde s’engagent ensemble contre le réchauffement.",
    createModel: createOddClimat,
  },
  {
    id: '2019-trou-noir',
    year: 2019,
    era: 'past',
    title: "La première image d’un trou noir",
    description: "Huit radiotélescopes reliés à travers la Terre photographient l’ombre d’un trou noir.",
    createModel: createTrouNoir,
  },
  {
    id: '2020-arnm',
    year: 2020,
    era: 'past',
    title: "Les vaccins à ARN messager",
    description: "Trente ans de recherche patiente deviennent un vaccin en moins d’un an.",
    createModel: createArnm,
  },
  {
    id: '2022-james-webb',
    year: 2022,
    era: 'past',
    title: "Le télescope spatial James-Webb",
    description: "Un miroir doré de 6,5 mètres remonte le temps jusqu’aux premières galaxies.",
    createModel: createJamesWebb,
  },
  {
    id: '2024-fusee',
    year: 2024,
    era: 'past',
    title: "La fusée rattrapée par sa tour",
    description: "Un premier étage géant revient se poser entre les bras de sa tour de lancement.",
    createModel: createFusee,
  },
  {
    id: '2026-prisme-ia',
    year: 2026,
    era: 'present',
    isInteractiveChallenge: true,
    title: "Prisme, le détecteur de vérité",
    description: "Collez un texte : Prisme en mesure la fiabilité et vous montre pourquoi.",
    createModel: createPrismeIA,
  },
  {
    id: '2029-evtol',
    year: 2029,
    era: 'future',
    title: "Les premiers taxis aériens électriques",
    description: "Des appareils électriques à décollage vertical relient aéroports et centres-villes.",
    createModel: createEvtol,
  },
  {
    id: '2030-ville-eponge',
    year: 2030,
    era: 'future',
    title: "Les villes-éponges",
    description: "Les villes boivent la pluie au lieu de la rejeter dans les égouts.",
    createModel: createVilleEponge,
  },
  {
    id: '2033-quantique-adn',
    year: 2033,
    era: 'future',
    title: "L’ordinateur quantique tolérant aux erreurs",
    description: "Des milliers de qubits logiques calculent enfin sans se laisser dérouter par le bruit.",
    createModel: createQuantiqueAdn,
  },
  {
    id: '2036-traducteur',
    year: 2036,
    era: 'future',
    title: "Le traducteur vocal universel",
    description: "Une oreillette traduit la parole en direct, en gardant la voix de celui qui parle.",
    createModel: createTraducteur,
  },
  {
    id: '2039-fusion',
    year: 2039,
    era: 'future',
    title: "La première centrale à fusion",
    description: "L’énergie des étoiles alimente pour la première fois un réseau électrique.",
    createModel: createFusion,
  },
  {
    id: '2042-bio-impression',
    year: 2042,
    era: 'future',
    title: "Le premier cœur bio-imprimé greffé",
    description: "Un cœur imprimé avec les cellules du patient bat dans sa propre poitrine.",
    createModel: createBioImpression,
  },
  {
    id: '2045-textile',
    year: 2045,
    era: 'future',
    title: "Le textile thermo-cinétique",
    description: "Une veste qui transforme la chaleur du corps et la marche en électricité.",
    createModel: createTextile,
  },
];
