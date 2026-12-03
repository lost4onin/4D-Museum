'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SCENE } from '@/lib/scene/config';
import { gold, marble } from './materials';

const C = SCENE.column;

function at<T extends THREE.BufferGeometry>(g: T, x: number, y: number, z = 0): T {
  g.translate(x, y, z);
  return g;
}

/** Tapered shaft with concave flutes, from y = 0.42 to 1.92. */
function flutedShaft() {
  const [rBottom, rTop] = C.shaftR;
  const g = new THREE.CylinderGeometry(rTop, rBottom, C.shaftH, 96, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const theta = Math.atan2(z, x);
    const groove = Math.pow(0.5 + 0.5 * Math.cos(theta * C.flutes), 6) * 0.08;
    pos.setX(i, x * (1 - groove));
    pos.setZ(i, z * (1 - groove));
  }
  g.computeVertexNormals();
  return at(g, 0, 0.42 + C.shaftH / 2);
}

function torus(radius: number, tube: number, y: number) {
  const g = new THREE.TorusGeometry(radius, tube, 12, 48);
  g.rotateX(Math.PI / 2);
  return at(g, 0, y);
}

function volute(side: -1 | 1) {
  const g = new THREE.CylinderGeometry(0.13, 0.13, 0.9, 32);
  g.rotateX(Math.PI / 2);
  return at(g, side * 0.42, 2.06);
}

function marbleParts() {
  const [pw, ph] = C.plinth;
  return mergeGeometries([
    at(new THREE.BoxGeometry(pw, ph, pw), 0, ph / 2),
    torus(0.38, 0.05, 0.27),
    torus(0.33, 0.05, 0.37),
    flutedShaft(),
    at(new THREE.CylinderGeometry(0.4, 0.32, 0.1, 48), 0, 2.02),
    volute(-1),
    volute(1),
    at(new THREE.BoxGeometry(C.abacus, 0.08, C.abacus), 0, C.height - 0.04),
  ]);
}

function goldParts() {
  const centre = (side: -1 | 1, face: -1 | 1) => {
    const g = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 16);
    g.rotateX(Math.PI / 2);
    return at(g, side * 0.42, 2.06, face * 0.455);
  };
  return mergeGeometries([
    at(new THREE.CylinderGeometry(0.29, 0.29, 0.05, 48), 0, 1.945),
    centre(-1, 1),
    centre(1, 1),
    centre(-1, -1),
    centre(1, -1),
  ]);
}

/** Fluted Ionic column in white marble, 2.2 m to the top of its abacus; its base sits at y = 0. */
export function Column() {
  const geometry = useMemo(() => ({ marble: marbleParts(), gold: goldParts() }), []);
  const materials = useMemo(() => ({ marble: marble(), gold: gold() }), []);
  return (
    <group>
      <mesh geometry={geometry.marble} material={materials.marble} />
      <mesh geometry={geometry.gold} material={materials.gold} />
    </group>
  );
}
