/**
 * 2020 — Les vaccins à ARN messager
 *
 * Un flacon de verre de glace à capsule d'or, et dans le verre un ruban d'ARN en or. À côté, la nanoparticule
 * lipidique qui porte le message jusqu'à la cellule : une perle de porcelaine.
 *
 * Contrat : createModel() → THREE.Group, ~1,4 × 1,7 × 0,8, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

const VIAL_R = 0.34;
const VIAL_H = 1.1;
const X = -0.2;

class Ribbon extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const a = t * Math.PI * 2 * 2.5;
    return target.set(Math.cos(a) * 0.15, 0.18 + t * (VIAL_H - 0.36), Math.sin(a) * 0.15);
  }
}

export function createModel() {
  const group = new THREE.Group();
  const vial = new THREE.Group();
  vial.position.x = X;
  group.add(vial);

  // Le flacon : un verre à épaule arrondie
  const profile = [
    [0.001, 0], [VIAL_R - 0.04, 0], [VIAL_R, 0.04], [VIAL_R, VIAL_H - 0.18], [VIAL_R - 0.08, VIAL_H - 0.06],
    [0.15, VIAL_H], [0.15, VIAL_H + 0.08],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  put(vial, new THREE.LatheGeometry(profile, 24), KIT.ice);

  // Capsule d'or et sa sertissure
  put(vial, new THREE.CylinderGeometry(0.19, 0.19, 0.16, 20), KIT.gold, { p: [0, VIAL_H + 0.14, 0] });
  put(vial, new THREE.CylinderGeometry(0.17, 0.17, 0.05, 20), KIT.gold, { p: [0, VIAL_H + 0.245, 0] });

  // Le message : un ruban d'or qui s'enroule dans le verre
  put(vial, new THREE.TubeGeometry(new Ribbon(), 40, 0.028, 4), KIT.gold);

  // L'étiquette de porcelaine
  put(vial, new THREE.CylinderGeometry(VIAL_R + 0.006, VIAL_R + 0.006, 0.3, 24, 1, true), KIT.porcelain, {
    p: [0, 0.42, 0],
  });

  // La nanoparticule lipidique, et sa coque de lipides en or
  put(group, new THREE.IcosahedronGeometry(0.2, 2), KIT.porcelain, { p: [0.55, 1.05, 0.1] });
  put(group, new THREE.TorusGeometry(0.24, 0.012, 3, 28), KIT.gold, { p: [0.55, 1.05, 0.1], r: [0.6, 0.3, 0] });

  return done(group);
}
