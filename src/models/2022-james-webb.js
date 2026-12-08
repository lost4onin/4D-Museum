/**
 * 2022 — Le télescope spatial James-Webb
 *
 * Le miroir de dix-huit hexagones d'or, debout et tourné vers la route, son petit miroir secondaire tenu par trois
 * bras ; dessous, le pare-soleil en losange à cinq couches, incliné vers le visiteur pour qu'on le voie.
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 2,1 × 1,0, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const HEX = 0.17;
const MIRROR_Y = 1.32;

/** Centres des 18 hexagones : deux anneaux autour d'un centre vide. */
function hexCentres() {
  const out = [];
  const w = HEX * Math.sqrt(3) + 0.012;
  const axial = [];
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const s = -q - r;
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(s));
      if (ring >= 1 && ring <= 2) axial.push([q, r]);
    }
  }
  for (const [q, r] of axial) out.push([w * (q + r / 2), w * r * (Math.sqrt(3) / 2)]);
  return out;
}

export function createModel() {
  const group = new THREE.Group();

  // Le pare-soleil : cinq losanges superposés, inclinés vers l'avant
  const shield = new THREE.Group();
  shield.position.set(0, 0.42, 0);
  shield.rotation.x = 0.42;
  group.add(shield);
  const layer = new THREE.CylinderGeometry(1, 1, 0.012, 4);
  for (let i = 0; i < 5; i++) {
    const k = 1 - i * 0.07;
    put(shield, layer, KIT.porcelain, { p: [0, i * 0.05, 0], r: [0, Math.PI / 4, 0], s: [0.95 * k, 1, 0.6 * k] });
  }
  // Le module de service, sous le miroir
  put(group, new THREE.BoxGeometry(0.34, 0.26, 0.3), KIT.lacquer, { p: [0, 0.66, -0.12] });
  put(group, new THREE.CylinderGeometry(0.04, 0.05, 0.4, 6), KIT.lacquer, { p: [0, 0.94, -0.18] });

  // Le miroir primaire, debout face à la route
  const mirror = new THREE.Group();
  mirror.position.set(0, MIRROR_Y, -0.18);
  mirror.rotation.x = -0.12;
  group.add(mirror);
  const hex = new THREE.CylinderGeometry(HEX, HEX, 0.04, 6);
  hex.rotateX(Math.PI / 2);
  hex.rotateZ(Math.PI / 6);
  for (const [x, y] of hexCentres()) put(mirror, hex, KIT.gold, { p: [x, y, 0] });

  // Le miroir secondaire et ses trois bras
  const secondary = [0, 0, 0.78];
  put(mirror, new THREE.CylinderGeometry(0.07, 0.07, 0.025, 12), KIT.gold, { p: secondary, r: [Math.PI / 2, 0, 0] });
  const strut = new THREE.CylinderGeometry(0.01, 0.01, 1, 4, 1, true);
  for (const a of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 - (2 * Math.PI) / 3]) {
    const base = new THREE.Vector3(Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
    const tip = new THREE.Vector3(...secondary);
    const mid = base.clone().add(tip).multiplyScalar(0.5);
    const dir = tip.clone().sub(base);
    const m = put(mirror, strut, KIT.lacquer, { p: [mid.x, mid.y, mid.z], s: [1, dir.length(), 1] });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }

  return done(group);
}
