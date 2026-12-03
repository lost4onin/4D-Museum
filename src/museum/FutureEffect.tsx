'use client';

import { Billboard } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { seeded } from '@/lib/random';
import { FLOOR_CLIP } from './materials';
import { scanlineTexture } from './textures';

const FLAKES = 16;
const LOOP = 4;

/** "Souvenir du futur": scanlines over the item and white/ice pixels flaking off upward. */
export function FutureEffect({ height, seed, reduced }: Readonly<{ height: number; seed: number; reduced: boolean }>) {
  const flakes = useRef<THREE.Points>(null);
  const { geometry, base, scan, flakeMaterial } = useMemo(() => {
    const rnd = seeded(seed);
    const base = Array.from({ length: FLAKES }, () => ({
      x: (rnd() - 0.5) * 1.0,
      y: height * (0.35 + rnd() * 0.7),
      phase: rnd() * LOOP,
    }));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
    const tex = scanlineTexture();
    tex.repeat.set(1, 90);
    return {
      geometry,
      base,
      scan: new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        clippingPlanes: FLOOR_CLIP,
      }),
      flakeMaterial: new THREE.PointsMaterial({
        color: '#EAF4F8',
        size: 0.04,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        clippingPlanes: FLOOR_CLIP,
      }),
    };
  }, [height, seed]);

  useFrame((state) => {
    const pts = flakes.current;
    if (!pts) return;
    const pos = pts.geometry.attributes.position as THREE.BufferAttribute;
    const t = reduced ? 0 : state.clock.elapsedTime;
    base.forEach((b, i) => {
      const life = ((t + b.phase) % LOOP) / LOOP;
      pos.setXYZ(i, b.x + Math.sin(life * 6 + i) * 0.03, b.y + life * 0.45, 0.05);
    });
    pos.needsUpdate = true;
  });

  return (
    <>
      <Billboard position={[0, height * 0.5, 0]}>
        <mesh material={scan}>
          <planeGeometry args={[1.1, height * 1.05]} />
        </mesh>
      </Billboard>
      <points ref={flakes} geometry={geometry} material={flakeMaterial} />
    </>
  );
}
