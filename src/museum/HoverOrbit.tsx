'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';

/** A 300° arc: the gap reads as motion around the item. */
const ARC = (300 / 360) * Math.PI * 2;
const TILT = THREE.MathUtils.degToRad(75);

/** Gold partial ring around the hovered item, tilted 75°: the cue that it can be clicked. */
export function HoverOrbit({ y }: Readonly<{ y: number }>) {
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: SCENE.gold, transparent: true, opacity: 0.9 }), []);
  return (
    <mesh name="hover-orbit" material={material} position={[0, y, 0]} rotation-x={TILT}>
      <torusGeometry args={[0.75, 0.012, 8, 96, ARC]} />
    </mesh>
  );
}
