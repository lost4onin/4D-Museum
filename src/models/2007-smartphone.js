/**
 * 2007 — L'ordinateur de poche tactile
 *
 * Une dalle d'obsidienne (laque marine) cerclée d'un filet d'or, son écran en verre de glace et sa grille d'icônes
 * en feuille d'or : l'objet se lit d'un coup d'œil, sans les couleurs d'un jouet. Légèrement incliné vers l'arrière,
 * comme posé sur un pupitre invisible.
 *
 * Contrat : createModel() → THREE.Group, ~1,0 × 1,9 × 0,3, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put, roundedSlab } from './item-kit.js';

const W = 0.98;
const H = 1.86;
const D = 0.1;

export function createModel() {
  const group = new THREE.Group();
  const phone = new THREE.Group();
  phone.position.set(0, H / 2 + 0.04, 0);
  phone.rotation.x = -0.12;
  group.add(phone);

  put(phone, roundedSlab(W, H, D, 0.14, 0.015), KIT.lacquer);
  // Filet d'or : un cadre à peine plus grand, en retrait derrière la dalle
  put(phone, roundedSlab(W + 0.04, H + 0.04, D * 0.6, 0.16, 0.008), KIT.gold, { p: [0, 0, -0.005] });
  // Écran de glace
  put(phone, roundedSlab(W - 0.14, H - 0.36, 0.012, 0.05, 0), KIT.ice, { p: [0, 0.03, D / 2 + 0.006] });

  // Grille d'icônes 3 × 4, en or
  const tile = new THREE.BoxGeometry(0.15, 0.15, 0.02);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      put(phone, tile, KIT.gold, { p: [(col - 1) * 0.25, 0.52 - row * 0.27, D / 2 + 0.02] });
    }
  }
  // Bouton d'accueil
  put(phone, new THREE.CylinderGeometry(0.055, 0.055, 0.02, 20), KIT.gold, {
    p: [0, -H / 2 + 0.1, D / 2 + 0.01],
    r: [Math.PI / 2, 0, 0],
  });

  return done(group);
}
