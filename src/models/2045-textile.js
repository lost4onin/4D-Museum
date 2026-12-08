/**
 * 2045 — Le textile qui produit l'énergie
 *
 * Un buste de porcelaine porte un gilet de laque marine parcouru de filaments d'or : l'habit qui récolte la chaleur
 * et le mouvement pour en faire de l'électricité. Un mât d'or le tient.
 *
 * Contrat : createModel() → THREE.Group, ~1,0 × 2,1 × 0,6, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const torso = [
  [0.001, 0.72], [0.24, 0.74], [0.3, 0.86], [0.28, 1.05], [0.31, 1.3], [0.36, 1.52], [0.3, 1.66], [0.12, 1.72],
  [0.07, 1.78],
].map(([x, y]) => new THREE.Vector2(x, y));

const vest = [
  [0.27, 0.82], [0.31, 0.86], [0.3, 1.05], [0.33, 1.3], [0.38, 1.52], [0.33, 1.64], [0.2, 1.68],
].map(([x, y]) => new THREE.Vector2(x, y));

export function createModel() {
  const group = new THREE.Group();

  // Mât et pied d'or
  put(group, new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8, 1, true), KIT.gold, { p: [0, 0.36, 0] });
  put(group, new THREE.CylinderGeometry(0.2, 0.24, 0.03, 20), KIT.gold, { p: [0, 0.015, 0] });

  // Le buste, aplati d'avant en arrière
  put(group, new THREE.LatheGeometry(torso, 20), KIT.porcelain, { s: [1, 1, 0.68] });
  put(group, new THREE.SphereGeometry(0.12, 12, 8), KIT.porcelain, { p: [0, 1.93, 0], s: [0.9, 1.2, 0.9] });

  // Le gilet, ouvert sur le devant
  put(group, new THREE.LatheGeometry(vest, 22, Math.PI * 0.62, Math.PI * 1.76), KIT.lacquer, { s: [1.03, 1, 0.72] });
  // Filaments d'or : trois cerceaux suivant le gilet, et deux montants
  for (const [y, r] of [[0.95, 0.31], [1.2, 0.33], [1.45, 0.385]]) {
    put(group, new THREE.TorusGeometry(r, 0.008, 3, 24, Math.PI * 1.76), KIT.gold, {
      p: [0, y, 0],
      r: [Math.PI / 2, 0, Math.PI * 0.62 - Math.PI / 2],
      s: [1.04, 0.73, 1],
    });
  }
  for (const a of [Math.PI * 0.75, Math.PI * 2.25]) {
    const x = Math.sin(a) * 0.33 * 1.04;
    const z = Math.cos(a) * 0.33 * 0.73;
    put(group, new THREE.BoxGeometry(0.012, 0.72, 0.012), KIT.gold, { p: [x, 1.24, z] });
  }

  return done(group);
}
