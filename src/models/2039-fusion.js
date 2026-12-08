/**
 * 2039 — La fusion nucléaire maîtrisée
 *
 * Un tokamak : six bobines d'or en forme de D dressées autour d'un tore de plasma en verre de glace, qui luit sur ses
 * bords ; au centre, le solénoïde de porcelaine.
 *
 * Contrat : createModel() → THREE.Group, ~1,9 × 1,7 × 1,9, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const C = 0.95;
const MAJOR = 0.62;
const COILS = 6;

/** Une bobine en D : un demi-cercle fermé par un segment droit, côté axe. */
function dCoil() {
  const s = new THREE.Shape();
  const r = 0.4;
  s.moveTo(0, -r);
  s.absarc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(0, -r);
  const hole = new THREE.Path();
  const ri = r - 0.07;
  hole.moveTo(0.04, -ri);
  hole.absarc(0.04, 0, ri, -Math.PI / 2, Math.PI / 2, false);
  hole.lineTo(0.04, -ri);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -0.03);
  return g;
}

export function createModel() {
  const group = new THREE.Group();
  const reactor = new THREE.Group();
  reactor.position.y = C;
  reactor.rotation.x = 0.28;
  group.add(reactor);

  // Le plasma
  put(reactor, new THREE.TorusGeometry(MAJOR, 0.17, 8, 28), KIT.ice, { r: [Math.PI / 2, 0, 0] });
  // Les bobines, dans des plans qui passent par l'axe
  const coil = dCoil();
  for (let i = 0; i < COILS; i++) {
    const a = (i / COILS) * Math.PI * 2 + Math.PI / 6;
    put(reactor, coil, KIT.gold, { p: [Math.cos(a) * (MAJOR - 0.3), 0, Math.sin(a) * (MAJOR - 0.3)], r: [0, -a, 0] });
  }
  // Solénoïde central et ses deux couronnes
  put(reactor, new THREE.CylinderGeometry(0.13, 0.13, 0.95, 16), KIT.porcelain);
  put(reactor, new THREE.TorusGeometry(0.16, 0.025, 4, 20), KIT.gold, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0] });
  put(reactor, new THREE.TorusGeometry(0.16, 0.025, 4, 20), KIT.gold, { p: [0, -0.4, 0], r: [Math.PI / 2, 0, 0] });

  return done(group);
}
