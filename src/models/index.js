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
import { MILESTONE_CATALOG } from './catalog.js';

const FACTORIES = {
  '2007-smartphone': createSmartphone,
  '2012-higgs-ia': createHiggsIA,
  '2012-crispr': createCrispr,
  '2015-odd-climat': createOddClimat,
  '2019-trou-noir': createTrouNoir,
  '2020-arnm': createArnm,
  '2022-james-webb': createJamesWebb,
  '2024-fusee': createFusee,
  '2026-prisme-ia': createPrismeIA,
  '2029-evtol': createEvtol,
  '2030-ville-eponge': createVilleEponge,
  '2033-quantique-adn': createQuantiqueAdn,
  '2036-traducteur': createTraducteur,
  '2039-fusion': createFusion,
  '2042-bio-impression': createBioImpression,
  '2045-textile': createTextile,
};

export const MUSEUM_MILESTONES = MILESTONE_CATALOG.map((m) => ({ ...m, createModel: FACTORIES[m.id] }));
