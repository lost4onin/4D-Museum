/**
 * 2033 — L'ordinateur quantique qui lit le vivant
 *
 * Le « lustre » d'or d'un réfrigérateur à dilution : des plateaux de plus en plus petits reliés par des tiges et des
 * spirales de câbles. Tout en bas, à l'endroit le plus froid, la puce : une minuscule capsule de lumière glacée où
 * s'enroule une double hélice. Un seul objet porte les deux idées.
 *
 * Contrat : createModel() → THREE.Group, ~1,4 × 2,15 × 1,4, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, glow, put } from './item-kit.js';

const PLATES = [
  { y: 2.05, r: 0.62 },
  { y: 1.62, r: 0.52 },
  { y: 1.2, r: 0.42 },
  { y: 0.8, r: 0.32 },
];
const CHIP_Y = 0.36;

class Coil extends THREE.Curve {
  constructor(r, y0, y1, phase) {
    super();
    Object.assign(this, { r, y0, y1, phase });
  }
  getPoint(t, target = new THREE.Vector3()) {
    const a = this.phase + t * Math.PI * 2 * 1.5;
    return target.set(Math.cos(a) * this.r, this.y0 + (this.y1 - this.y0) * t, Math.sin(a) * this.r);
  }
}

export function createModel() {
  const group = new THREE.Group();

  // Plateaux
  for (const { y, r } of PLATES) {
    put(group, new THREE.CylinderGeometry(r, r, 0.05, 24), KIT.gold, { p: [0, y, 0] });
  }
  // Tiges entre les plateaux
  const rod = new THREE.CylinderGeometry(0.014, 0.014, 1, 4, 1, true);
  for (let i = 0; i < PLATES.length - 1; i++) {
    const top = PLATES[i];
    const bottom = PLATES[i + 1];
    const h = top.y - bottom.y;
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + i * 0.5;
      const rr = bottom.r * 0.8;
      put(group, rod, KIT.gold, { p: [Math.cos(a) * rr, bottom.y + h / 2, Math.sin(a) * rr], s: [1, h, 1] });
    }
    // Une spirale de câble par étage
    put(group, new THREE.TubeGeometry(new Coil(bottom.r * 0.45, bottom.y, top.y, i), 16, 0.012, 3), KIT.gold);
  }
  // La tige centrale jusqu'à la puce
  put(group, new THREE.CylinderGeometry(0.02, 0.02, PLATES[3].y - CHIP_Y, 6, 1, true), KIT.gold, {
    p: [0, (PLATES[3].y + CHIP_Y) / 2, 0],
  });

  // La puce : une capsule de verre où brille une double hélice
  put(group, new THREE.CapsuleGeometry(0.11, 0.22, 3, 12), KIT.ice, { p: [0, CHIP_Y - 0.04, 0] });
  for (const phase of [0, Math.PI]) {
    put(group, new THREE.TubeGeometry(new Coil(0.05, CHIP_Y - 0.17, CHIP_Y + 0.09, phase), 14, 0.012, 3), glow(0x9ed8ee));
  }

  return done(group);
}
