/**
 * 2029 — Le taxi volant électrique (eVTOL)
 *
 * Une cabine de porcelaine à verrière de glace, portée par quatre bras d'or qui tiennent chacun un rotor caréné :
 * un disque de glace dans un carénage d'or. L'appareil flotte déjà : pas de balise sous lui.
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 1,3 × 1,6, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const C = 1.0;

export function createModel() {
  const group = new THREE.Group();
  const craft = new THREE.Group();
  craft.position.set(0, C, 0);
  craft.rotation.set(0.12, -0.35, 0);
  group.add(craft);

  // Cabine : une capsule couchée, nez vers l'avant, et sa verrière
  put(craft, new THREE.CapsuleGeometry(0.24, 0.62, 4, 12), KIT.porcelain, { r: [Math.PI / 2, 0, 0], s: [1, 1, 0.85] });
  put(craft, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), KIT.ice, {
    p: [0, 0.1, 0.26],
    r: [0.5, 0, 0],
    s: [1, 0.7, 1.25],
  });
  // Patins d'or
  for (const x of [-0.17, 0.17]) {
    put(craft, new THREE.BoxGeometry(0.025, 0.025, 0.8), KIT.gold, { p: [x, -0.3, 0] });
    put(craft, new THREE.BoxGeometry(0.02, 0.14, 0.02), KIT.gold, { p: [x, -0.22, 0.2] });
    put(craft, new THREE.BoxGeometry(0.02, 0.14, 0.02), KIT.gold, { p: [x, -0.22, -0.2] });
  }

  // Quatre bras et leurs rotors carénés
  const arm = new THREE.BoxGeometry(0.62, 0.035, 0.05);
  const duct = new THREE.TorusGeometry(0.27, 0.03, 3, 22);
  duct.rotateX(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(0.25, 0.25, 0.01, 18);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const end = [sx * 0.66, 0.14, sz * 0.42];
    const angle = Math.atan2(sz * 0.42, sx * 0.66);
    put(craft, arm, KIT.gold, { p: [end[0] / 2, 0.1, end[2] / 2], r: [0, -angle, 0], s: [Math.hypot(end[0], end[2]) / 0.62, 1, 1] });
    put(craft, duct, KIT.gold, { p: end });
    put(craft, disc, KIT.ice, { p: end });
  }

  return done(group);
}
