'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { columnGeometry } from './column/geometry';
import { marbleMaterial } from './column/marble';
import { columnSlots } from './column/slots';
import { SCENE } from '@/lib/scene/config';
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
/** Columns farther than this (m) are drawn with the cheaper marble. */
export const FAR_COLUMN = 20;
/** A column's bounding sphere: it stands on its base point, 2.2 m tall, 0.5 m wide at the abacus. */
const SPHERE_R = 1.4;

/** True for a slot that is parked out of sight (not risen yet) or sunk wholly under the floor. */
export function slotHidden(y: number): boolean {
  return y < -999 || y + SCENE.column.height <= SCENE.floorY + 0.01;
}

/**
 * Every column of the road in three draw calls: near marble, far marble (fewer polygons) and gold. Each stand writes
 * its column's pose into `columnSlots`; this reads them after the stands, every frame, and only draws the columns that
 * are risen and in view. The meshes themselves are never culled (their bounds are the base geometry's, not the
 * instances'), so the frustum test is done here per column.
 */
export function Colonnade() {
  const near = useRef<THREE.InstancedMesh>(null);
  const far = useRef<THREE.InstancedMesh>(null);
  const goldMesh = useRef<THREE.InstancedMesh>(null);
  const g = useMemo(() => columnGeometry(), []);
  const m = useMemo(() => columnMaterials(), []);
  const tmp = useMemo(() => new THREE.Matrix4(), []);
  const frustum = useMemo(() => new THREE.Frustum(), []);
  const viewProj = useMemo(() => new THREE.Matrix4(), []);
  const sphere = useMemo(() => new THREE.Sphere(new THREE.Vector3(), SPHERE_R), []);

  useLayoutEffect(() => {
    for (const mesh of [near.current, far.current, goldMesh.current]) {
      if (!mesh) continue;
      mesh.frustumCulled = false;
      for (let i = 0; i < CAPACITY; i++) mesh.setMatrixAt(i, HIDDEN);
      mesh.count = 0;
    }
  }, []);

  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProj);
    const cam = camera.position;
    let n = 0;
    let f = 0;
    let gl = 0;
    for (const s of columnSlots.values()) {
      if (slotHidden(s.y)) continue;
      sphere.center.set(s.x, s.y + SCENE.column.height / 2, s.z);
      if (!frustum.intersectsSphere(sphere)) continue;
      tmp.makeTranslation(s.x, s.y, s.z);
      if (Math.hypot(s.x - cam.x, s.z - cam.z) > FAR_COLUMN) {
        if (f < CAPACITY) far.current?.setMatrixAt(f++, tmp);
      } else if (n < CAPACITY) {
        near.current?.setMatrixAt(n++, tmp);
      }
      if (gl < CAPACITY) goldMesh.current?.setMatrixAt(gl++, tmp);
    }
    set(near.current, n);
    set(far.current, f);
    set(goldMesh.current, gl);
  });

  return (
    <group name="colonnade">
      <instancedMesh ref={near} args={[g.marble, m.marble, CAPACITY]} />
      <instancedMesh ref={goldMesh} args={[g.gold, m.gold, CAPACITY]} />
      <instancedMesh ref={far} args={[g.marbleFar, m.marble, CAPACITY]} />
    </group>
  );
}

function set(mesh: THREE.InstancedMesh | null, count: number) {
  if (!mesh) return;
  mesh.count = count;
  mesh.instanceMatrix.needsUpdate = true;
}
