/**
 * 2012 — Le boson de Higgs
 *
 * Un anneau d'or (le LHC) dressé face au visiteur ; en son centre, le boson : une sphère de verre de glace autour
 * d'un cœur de lumière blanche, d'où jaillissent les traces de la collision en fils d'or.
 *
 * Contrat : createModel() → THREE.Group, ~1,9 × 1,95 × 0,3, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, glow, put } from './item-kit.js';

const C = 1.0;
const R = 0.86;

export function createModel() {
  const group = new THREE.Group();

  // L'accélérateur : un anneau principal et un fin anneau intérieur
  put(group, new THREE.TorusGeometry(R, 0.075, 6, 40), KIT.gold, { p: [0, C, 0] });
  put(group, new THREE.TorusGeometry(R - 0.16, 0.018, 3, 32), KIT.gold, { p: [0, C, 0] });
  // Quatre détecteurs sur l'anneau
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    put(group, new THREE.CylinderGeometry(0.13, 0.13, 0.2, 12), KIT.gold, {
      p: [Math.cos(a) * R, C + Math.sin(a) * R, 0],
      r: [Math.PI / 2, 0, 0],
    });
  }

  // Le boson
  put(group, new THREE.IcosahedronGeometry(0.3, 2), KIT.ice, { p: [0, C, 0] });
  put(group, new THREE.IcosahedronGeometry(0.12, 1), glow(0xfff4e0), { p: [0, C, 0] });

  // Traces de la collision
  const track = new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true);
  track.translate(0, 0.5, 0);
  const tracks = [
    [0.2, 0.52], [0.9, 0.45], [1.7, 0.5], [2.4, 0.4], [3.1, 0.55], [3.9, 0.42], [4.6, 0.5], [5.5, 0.47],
  ];
  for (const [a, len] of tracks) {
    put(group, track, KIT.gold, { p: [0, C, 0], r: [0, 0, a], s: [1, len, 1] });
  }

  return done(group);
}
