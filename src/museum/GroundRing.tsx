'use client';

import { forwardRef, useMemo } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { rimPulse, smoothstep } from '@/lib/scene/emerge';
import { GOLD_LEAF } from './materials';
import { glowTexture } from './textures';

/** The opening is wide enough for the square plinth's corners (half-diagonal 0.61 m). */
export const RING_R = 0.62;

/**
 * The gold-rimmed opening in the quartz a column rises through. Driven by its stand with `driveRing`: the rim catches
 * the light while the marble passes it, and the opening closes as the plinth settles on the floor.
 */
export const GroundRing = forwardRef<THREE.Group>(function GroundRing(_, ref) {
  const m = useMemo(
    () => ({
      rim: new THREE.MeshStandardMaterial({
        color: GOLD_LEAF,
        emissive: '#8A5200',
        emissiveIntensity: 0.5,
        metalness: 0.8,
        roughness: 0.3,
        transparent: true,
      }),
      hole: new THREE.MeshBasicMaterial({ color: '#0B1433', transparent: true, opacity: 0.6, depthWrite: false }),
      glow: new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#9ED8EE',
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
      <mesh material={m.hole} name="hole">
        <circleGeometry args={[RING_R, 48]} />
      </mesh>
      <mesh material={m.rim} name="rim">
        <ringGeometry args={[RING_R, RING_R + 0.035, 64]} />
      </mesh>
      <mesh material={m.glow} name="glow">
        <planeGeometry args={[2.2, 2.2]} />
      </mesh>
    </group>
  );
});

/** Sets the ring for a column `rise` up (u = its emergence progress); hidden once the plinth stands on the quartz. */
export function driveRing(ring: THREE.Object3D, rise: number, u: number, reduced: boolean) {
  const open = 1 - smoothstep((rise - 0.96) / 0.04);
  ring.visible = open > 0.001;
  if (!ring.visible) return;
  for (const child of ring.children) {
    const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (child.name === 'glow') mat.opacity = 0.5 * (1 - rise) * open;
    else if (child.name === 'hole') mat.opacity = 0.6 * open;
    else if (child.name === 'rim') {
      mat.opacity = open;
      (mat as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + (reduced ? 0 : 0.9 * rimPulse(u));
    }
  }
}
