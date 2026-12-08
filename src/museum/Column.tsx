'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { columnGeometry } from './column/geometry';
import { marbleMaterial } from './column/marble';
import { columnSlots } from './column/slots';
import { gold } from './materials';

let materials: { marble: THREE.Material; gold: THREE.Material } | null = null;

/** One marble and one gold material for every column. */
export function columnMaterials() {
  materials ??= { marble: marbleMaterial(), gold: gold() };
  return materials;
}

/** One Ionic column in white marble, 2.2 m to the top of its abacus; its base sits at y = 0. */
export function Column() {
  const g = useMemo(() => columnGeometry(), []);
  const m = useMemo(() => columnMaterials(), []);
  return (
    <group>
      <mesh geometry={g.marble} material={m.marble} />
      <mesh geometry={g.gold} material={m.gold} />
    </group>
  );
}

const CAPACITY = 32;
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Every column of the road in two draw calls: one instanced mesh for the marble, one for the gold. Each stand writes
 * its column's pose into `columnSlots`; this reads them after the stands, every frame.
 */
export function Colonnade() {
  const marble = useRef<THREE.InstancedMesh>(null);
  const goldMesh = useRef<THREE.InstancedMesh>(null);
  const g = useMemo(() => columnGeometry(), []);
  const m = useMemo(() => columnMaterials(), []);
  const tmp = useMemo(() => new THREE.Matrix4(), []);

  useLayoutEffect(() => {
    for (const mesh of [marble.current, goldMesh.current]) {
      if (!mesh) continue;
      mesh.frustumCulled = false;
      for (let i = 0; i < CAPACITY; i++) mesh.setMatrixAt(i, HIDDEN);
      mesh.count = 0;
    }
  }, []);

  useFrame(() => {
    let i = 0;
    for (const s of columnSlots.values()) {
      if (i >= CAPACITY) break;
      tmp.makeTranslation(s.x, s.y, s.z);
      marble.current?.setMatrixAt(i, tmp);
      goldMesh.current?.setMatrixAt(i, tmp);
      i++;
    }
    for (const mesh of [marble.current, goldMesh.current]) {
      if (!mesh) continue;
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="colonnade">
      <instancedMesh ref={marble} args={[g.marble, m.marble, CAPACITY]} />
      <instancedMesh ref={goldMesh} args={[g.gold, m.gold, CAPACITY]} />
    </group>
  );
}
