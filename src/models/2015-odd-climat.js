/**
 * 2015 — Les 17 Objectifs de développement durable
 *
 * Un globe de porcelaine cerclé de méridiens d'or, au centre de la roue des ODD : dix-sept segments d'or séparés par
 * un fin jour, comme l'emblème. « ODD » se lit au premier regard.
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 2,0 × 0,6, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const C = 1.02;
const GLOBE = 0.52;
const WHEEL = 0.86;
const GOALS = 17;

export function createModel() {
  const group = new THREE.Group();

  // Le globe, légèrement incliné sur son axe
  const globe = new THREE.Group();
  globe.position.set(0, C, 0);
  globe.rotation.z = 0.41;
  group.add(globe);
  put(globe, new THREE.SphereGeometry(GLOBE, 18, 12), KIT.porcelain);
  // Équateur et deux méridiens
  put(globe, new THREE.TorusGeometry(GLOBE + 0.01, 0.012, 3, 28), KIT.gold, { r: [Math.PI / 2, 0, 0] });
  put(globe, new THREE.TorusGeometry(GLOBE + 0.01, 0.012, 3, 28), KIT.gold, { r: [0, 0.5, 0] });
  put(globe, new THREE.TorusGeometry(GLOBE + 0.01, 0.012, 3, 28), KIT.gold, { r: [0, -0.7, 0] });
  // L'axe
  put(globe, new THREE.CylinderGeometry(0.014, 0.014, GLOBE * 2 + 0.24, 5, 1, true), KIT.gold);

  // La roue : 17 segments plats, un jour entre chacun
  const step = (Math.PI * 2) / GOALS;
  const segment = new THREE.TorusGeometry(WHEEL, 0.085, 3, 4, step * 0.84);
  segment.scale(1, 1, 0.45);
  for (let i = 0; i < GOALS; i++) {
    put(group, segment, KIT.gold, { p: [0, C, 0], r: [0, 0, Math.PI / 2 + i * step + step * 0.08] });
  }

  return done(group);
}
