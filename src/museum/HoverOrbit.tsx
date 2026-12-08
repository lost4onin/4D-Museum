'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';

/** A 300° arc: the gap reads as motion around the item. */
const ARC = (300 / 360) * Math.PI * 2;
const TILT = THREE.MathUtils.degToRad(80);
const FADE_S = 0.25;

/** Gold partial ring around the hovered item, tilted 80°: the cue that it can be clicked. Fades and grows in. */
export function HoverOrbit({ y, reduced = false }: Readonly<{ y: number; reduced?: boolean }>) {
  const mesh = useRef<THREE.Mesh>(null);
  const t = useRef(reduced ? FADE_S : 0);
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ color: SCENE.gold, transparent: true, opacity: reduced ? 0.9 : 0, toneMapped: false }),
    [reduced],
  );
  useFrame((_, delta) => {
    if (!mesh.current) return;
    t.current = Math.min(FADE_S, t.current + Math.min(delta, 0.1));
    const k = t.current / FADE_S;
    const e = 1 - Math.pow(1 - k, 3);
    (mesh.current.material as THREE.MeshBasicMaterial).opacity = 0.9 * e;
    mesh.current.scale.setScalar(0.85 + 0.15 * e);
  });
  return (
    <mesh ref={mesh} name="hover-orbit" material={material} position={[0, y, 0]} rotation-x={TILT}>
      <torusGeometry args={[0.75, 0.012, 8, 96, ARC]} />
    </mesh>
  );
}
