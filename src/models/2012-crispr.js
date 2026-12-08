/**
 * 2012 — CRISPR-Cas9, les ciseaux génétiques
 *
 * Une double hélice de porcelaine aux barreaux d'or ; Cas9, une pince de verre de glace, l'enserre à mi-hauteur, et
 * l'étincelle blanche de la coupure jaillit à l'endroit où les deux brins s'ouvrent.
 *
 * Contrat : createModel() → THREE.Group, ~1,2 × 2,0 × 1,2, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, glow, put } from './item-kit.js';

const BOTTOM = 0.08;
const TOP = 1.98;
const R = 0.3;
const TURNS = 1.6;
const CUT = 1.03;
const GAP = 0.08;

class Helix extends THREE.Curve {
  constructor(phase, y0, y1) {
    super();
    this.phase = phase;
    this.y0 = y0;
    this.y1 = y1;
  }
  getPoint(t, target = new THREE.Vector3()) {
    const y = this.y0 + (this.y1 - this.y0) * t;
    const a = this.phase + ((y - BOTTOM) / (TOP - BOTTOM)) * TURNS * Math.PI * 2;
    return target.set(Math.cos(a) * R, y, Math.sin(a) * R);
  }
}

export function createModel() {
  const group = new THREE.Group();

  // Deux brins, chacun coupé en deux à la hauteur de la coupure
  for (const phase of [0, Math.PI]) {
    put(group, new THREE.TubeGeometry(new Helix(phase, BOTTOM, CUT - GAP), 18, 0.045, 5), KIT.porcelain);
    put(group, new THREE.TubeGeometry(new Helix(phase, CUT + GAP, TOP), 18, 0.045, 5), KIT.porcelain);
  }

  // Barreaux d'or entre les brins
  const rung = new THREE.CylinderGeometry(0.018, 0.018, R * 2, 5, 1, true);
  rung.rotateZ(Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const y = BOTTOM + 0.1 + (i / 11) * (TOP - BOTTOM - 0.2);
    if (Math.abs(y - CUT) < 0.14) continue;
    const a = ((y - BOTTOM) / (TOP - BOTTOM)) * TURNS * Math.PI * 2;
    put(group, rung, KIT.gold, { p: [0, y, 0], r: [0, -a, 0] });
  }

  // Cas9 : une pince de glace ouverte vers le visiteur
  put(group, new THREE.TorusGeometry(0.46, 0.1, 6, 18, Math.PI * 1.35), KIT.ice, {
    p: [0, CUT, 0],
    r: [Math.PI / 2, 0, Math.PI * 0.82],
  });
  put(group, new THREE.TorusGeometry(0.46, 0.022, 4, 24, Math.PI * 1.35), KIT.gold, {
    p: [0, CUT + 0.11, 0],
    r: [Math.PI / 2, 0, Math.PI * 0.82],
  });

  // L'étincelle de la coupure
  put(group, new THREE.OctahedronGeometry(0.07, 0), glow(0xfff4e0), { p: [0, CUT, R * 0.2] });
  put(group, new THREE.OctahedronGeometry(0.04, 0), glow(0xfff4e0), { p: [0.11, CUT + 0.05, R * 0.4], s: [1, 2.2, 1] });
  put(group, new THREE.OctahedronGeometry(0.04, 0), glow(0xfff4e0), { p: [-0.1, CUT - 0.05, R * 0.4], s: [1, 2.2, 1] });

  return done(group);
}
