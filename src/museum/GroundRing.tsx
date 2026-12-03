'use client';

import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { glowTexture } from './textures';

/** The gold-rimmed opening in the quartz where a column sleeps; `glow` is driven by the stand. */
export const GroundRing = forwardRef<THREE.Group>(function GroundRing(_, ref) {
  const m = useMemo(
    () => ({
      rim: new THREE.MeshStandardMaterial({ color: SCENE.gold, emissive: '#6B3F00', emissiveIntensity: 0.5 }),
      hole: new THREE.MeshBasicMaterial({ color: '#0B1433', transparent: true, opacity: 0.6, depthWrite: false }),
      glow: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    }),
    [],
  );
  return (
    <group ref={ref} position={[0, SCENE.floorY + 0.012, 0]} rotation-x={-Math.PI / 2}>
      <mesh material={m.hole}>
        <circleGeometry args={[0.6, 48]} />
      </mesh>
      <mesh material={m.rim}>
        <ringGeometry args={[0.6, 0.64, 64]} />
      </mesh>
      <mesh material={m.glow} name="glow">
        <planeGeometry args={[2.2, 2.2]} />
      </mesh>
    </group>
  );
});
