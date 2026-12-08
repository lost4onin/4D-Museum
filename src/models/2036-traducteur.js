/**
 * 2036 — Le traducteur universel en temps réel
 *
 * Deux bulles de parole en verre de glace, l'une face à l'autre, reliées par une onde d'or ; sous elles, l'oreillette
 * de porcelaine qui fait passer l'une dans la langue de l'autre.
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 1,9 × 0,5, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put, roundedSlab } from './item-kit.js';

class Wave extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const x = -0.42 + t * 0.84;
    const env = Math.sin(t * Math.PI);
    return target.set(x, 1.38 + Math.sin(t * Math.PI * 6) * 0.13 * env, 0.08);
  }
}

function bubble(group, x, y, flip) {
  put(group, roundedSlab(0.74, 0.5, 0.14, 0.2, 0.02), KIT.ice, { p: [x, y, 0] });
  // La pointe de la bulle
  put(group, new THREE.ConeGeometry(0.08, 0.2, 3), KIT.ice, {
    p: [x + flip * 0.2, y - 0.3, 0],
    r: [0, 0, Math.PI + flip * 0.45],
    s: [1, 1, 0.5],
  });
  // Trois lignes de texte en or
  const line = new THREE.BoxGeometry(0.44, 0.035, 0.02);
  for (let i = 0; i < 3; i++) {
    put(group, line, KIT.gold, { p: [x - (i === 2 ? 0.08 : 0), y + 0.1 - i * 0.1, 0.08], s: [i === 2 ? 0.6 : 1, 1, 1] });
  }
}

export function createModel() {
  const group = new THREE.Group();

  bubble(group, -0.62, 1.56, 1);
  bubble(group, 0.62, 1.2, -1);
  put(group, new THREE.TubeGeometry(new Wave(), 48, 0.018, 4), KIT.gold);

  // L'oreillette
  const bud = new THREE.Group();
  bud.position.set(0, 0.52, 0.05);
  bud.rotation.set(0.2, -0.5, 0.25);
  group.add(bud);
  put(bud, new THREE.SphereGeometry(0.2, 16, 10), KIT.porcelain, { s: [1, 0.9, 0.8] });
  put(bud, new THREE.CapsuleGeometry(0.06, 0.38, 3, 10), KIT.porcelain, { p: [0.08, -0.3, -0.04], r: [0, 0, 0.3] });
  put(bud, new THREE.TorusGeometry(0.1, 0.015, 3, 20), KIT.gold, { p: [0, 0, 0.16] });

  return done(group);
}
