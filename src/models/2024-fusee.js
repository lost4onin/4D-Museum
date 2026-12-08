/**
 * 2024 — Le premier étage de fusée rattrapé par sa tour
 *
 * Une fusée de porcelaine à bague d'or, suspendue entre les deux « baguettes » d'or de sa tour de lancement en laque
 * marine : le rattrapage en plein vol, figé à l'instant où les bras se referment.
 *
 * Contrat : createModel() → THREE.Group, ~1,6 × 2,15 × 0,8, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const R = 0.17;
const X = 0.22;
const BASE = 0.16;
const BODY = 1.5;
const CATCH = 1.32;
const TOWER_X = -0.5;

export function createModel() {
  const group = new THREE.Group();

  // La fusée
  put(group, new THREE.CylinderGeometry(R, R, BODY, 18, 1, true), KIT.porcelain, { p: [X, BASE + BODY / 2, 0] });
  const nose = [
    [R, 0], [R * 0.96, 0.12], [R * 0.75, 0.3], [R * 0.4, 0.42], [0.001, 0.47],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  put(group, new THREE.LatheGeometry(nose, 18), KIT.porcelain, { p: [X, BASE + BODY, 0] });
  // Bague d'or et bas d'or
  put(group, new THREE.CylinderGeometry(R + 0.012, R + 0.012, 0.08, 18, 1, true), KIT.gold, { p: [X, CATCH, 0] });
  put(group, new THREE.CylinderGeometry(R + 0.01, R * 0.9, 0.16, 18), KIT.gold, { p: [X, BASE + 0.02, 0] });
  // Ailerons-grilles
  const fin = new THREE.BoxGeometry(0.16, 0.13, 0.02);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    put(group, fin, KIT.gold, {
      p: [X + Math.cos(a) * (R + 0.07), BASE + BODY - 0.12, Math.sin(a) * (R + 0.07)],
      r: [0, -a, 0],
    });
  }

  // La tour : un pylône de laque, et ses entretoises d'or
  const tower = new THREE.Group();
  tower.position.x = TOWER_X;
  group.add(tower);
  put(tower, new THREE.BoxGeometry(0.24, 2.1, 0.24), KIT.lacquer, { p: [0, 1.05, 0] });
  const brace = new THREE.BoxGeometry(0.26, 0.022, 0.26);
  for (let y = 0.25; y < 2.05; y += 0.3) put(tower, brace, KIT.gold, { p: [0, y, 0] });

  // Les deux bras, refermés sous la bague
  const arm = new THREE.BoxGeometry(0.95, 0.07, 0.06);
  for (const z of [-1, 1]) {
    put(tower, arm, KIT.gold, { p: [0.47, CATCH - 0.08, z * (R + 0.04)], r: [0, z * 0.12, 0] });
  }
  put(tower, new THREE.BoxGeometry(0.1, 0.16, 0.5), KIT.gold, { p: [0.12, CATCH - 0.08, 0] });

  return done(group);
}
