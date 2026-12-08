/**
 * 2019 — La première image d'un trou noir (M87*)
 *
 * D'après l'image de l'Event Horizon Telescope : une ombre d'un noir absolu au cœur d'un épais anneau de lumière,
 * plus brillant sur son bord inférieur (effet Doppler). Rien d'autre : pas d'anneaux de planète.
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 1,9 × 0,4, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { done, glow, put, verticalGradient } from './item-kit.js';

const C = 0.98;

export function createModel() {
  const group = new THREE.Group();

  // L'ombre : un noir sans lumière
  put(group, new THREE.SphereGeometry(0.5, 18, 12), glow(0x000000), { p: [0, C, -0.02] });

  // L'anneau de photons, chaud et éclatant en bas, cramoisi sombre en haut
  const ring = verticalGradient(new THREE.TorusGeometry(0.7, 0.2, 10, 36), 0xfff0c8, 0x4a0a14);
  put(group, ring, glow(0xffffff), { p: [0, C, 0] });
  // Un liseré intérieur plus vif
  const inner = verticalGradient(new THREE.TorusGeometry(0.53, 0.025, 4, 40), 0xfffaf0, 0xc0603a);
  put(group, inner, glow(0xffffff), { p: [0, C, 0.03] });

  return done(group);
}
