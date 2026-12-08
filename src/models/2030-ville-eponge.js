/**
 * 2030 — La ville-éponge
 *
 * Trois tours de marbre aux dalles cerclées d'or, coiffées de jardins ; à leurs pieds, l'eau de pluie retenue
 * serpente en un ruban de verre de glace, et quelques gouttes tombent encore au-dessus de la ville.
 *
 * Contrat : createModel() → THREE.Group, ~1,8 × 2,0 × 1,2, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const TOWERS = [
  { x: -0.5, z: -0.15, w: 0.42, h: 1.25 },
  { x: 0.08, z: -0.3, w: 0.48, h: 1.7 },
  { x: 0.6, z: 0.05, w: 0.38, h: 1.0 },
];

class Stream extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const x = -0.95 + t * 1.9;
    return target.set(x, 0.04, 0.36 + Math.sin(t * Math.PI * 2.2) * 0.2);
  }
}

export function createModel() {
  const group = new THREE.Group();

  for (const { x, z, w, h } of TOWERS) {
    put(group, new THREE.BoxGeometry(w, h, w), KIT.porcelain, { p: [x, h / 2, z] });
    // Dalles d'or tous les 0,28
    const slab = new THREE.BoxGeometry(w + 0.04, 0.025, w + 0.04);
    for (let y = 0.28; y < h - 0.05; y += 0.28) put(group, slab, KIT.gold, { p: [x, y, z] });
    // Le jardin du toit : une couronne d'or et un dôme de glace
    put(group, new THREE.BoxGeometry(w + 0.06, 0.05, w + 0.06), KIT.gold, { p: [x, h + 0.02, z] });
    put(group, new THREE.SphereGeometry(w * 0.42, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), KIT.ice, {
      p: [x, h + 0.045, z],
    });
  }

  // Le ruban d'eau retenue
  const stream = new THREE.TubeGeometry(new Stream(), 40, 0.05, 4);
  stream.scale(1, 0.5, 1);
  put(group, stream, KIT.ice);

  // Gouttes de pluie
  const drop = new THREE.OctahedronGeometry(0.035, 0);
  for (const [x, y, z] of [[-0.8, 1.85, 0.2], [-0.25, 2.0, 0.3], [0.45, 1.75, 0.25], [0.82, 1.5, -0.1], [-0.6, 1.6, -0.3]]) {
    put(group, drop, KIT.ice, { p: [x, y, z], s: [1, 1.8, 1] });
  }

  return done(group);
}
