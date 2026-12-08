/**
 * 2042 — La bio-impression d'organes
 *
 * Un portique d'or au-dessus d'une cuve de verre de glace ; dans la cuve, un cœur qui prend forme, d'un cramoisi
 * lumineux, et la buse d'or qui le dépose couche après couche.
 *
 * Contrat : createModel() → THREE.Group, ~1,6 × 2,0 × 1,2, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, glow, put, verticalGradient } from './item-kit.js';

const VAT_R = 0.46;
const VAT_H = 0.95;
const TOP = 1.92;

/** Un cœur stylisé : deux lobes et une pointe. */
function heart(group) {
  const h = new THREE.Group();
  h.position.set(0, 0.5, 0);
  h.rotation.z = Math.PI;
  group.add(h);
  const lobe = verticalGradient(new THREE.SphereGeometry(0.15, 12, 8), 0x8a1538, 0xe0607a);
  put(h, lobe, glow(0xffffff), { p: [-0.1, -0.05, 0] });
  put(h, lobe, glow(0xffffff), { p: [0.1, -0.05, 0] });
  const tip = verticalGradient(new THREE.ConeGeometry(0.22, 0.34, 12), 0xe0607a, 0x8a1538);
  put(h, tip, glow(0xffffff), { p: [0, 0.14, 0] });
}

export function createModel() {
  const group = new THREE.Group();

  // La cuve
  put(group, new THREE.CylinderGeometry(VAT_R, VAT_R, VAT_H, 28, 1, true), KIT.ice, { p: [0, VAT_H / 2 + 0.04, 0] });
  put(group, new THREE.TorusGeometry(VAT_R, 0.022, 4, 32), KIT.gold, { p: [0, VAT_H + 0.04, 0], r: [Math.PI / 2, 0, 0] });
  put(group, new THREE.TorusGeometry(VAT_R, 0.022, 4, 32), KIT.gold, { p: [0, 0.04, 0], r: [Math.PI / 2, 0, 0] });
  heart(group);

  // Le portique : deux montants et une traverse
  const post = new THREE.BoxGeometry(0.06, TOP, 0.06);
  for (const x of [-0.72, 0.72]) put(group, post, KIT.gold, { p: [x, TOP / 2, 0] });
  put(group, new THREE.BoxGeometry(1.5, 0.07, 0.08), KIT.gold, { p: [0, TOP, 0] });
  // Le chariot et la buse
  put(group, new THREE.BoxGeometry(0.2, 0.14, 0.16), KIT.gold, { p: [0.08, TOP - 0.1, 0] });
  put(group, new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), KIT.gold, { p: [0.08, TOP - 0.6, 0] });
  put(group, new THREE.ConeGeometry(0.05, 0.12, 10), KIT.gold, { p: [0.08, TOP - 1.1, 0], r: [Math.PI, 0, 0] });

  return done(group);
}
