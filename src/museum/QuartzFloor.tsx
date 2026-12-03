'use client';

import { useMemo } from 'react';
import { SCENE } from '@/lib/scene/config';
import { QUARTZ_REPEAT_M, quartzTexture } from './textures';

const SIZE = 600;

/** Infinite-looking white quartz esplanade, 1.5 m blocks. */
export function QuartzFloor() {
  const map = useMemo(() => {
    const tex = quartzTexture();
    tex.repeat.set(SIZE / QUARTZ_REPEAT_M, SIZE / QUARTZ_REPEAT_M);
    return tex;
  }, []);

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, SCENE.floorY, -SIZE / 2 + 40]}>
      <planeGeometry args={[SIZE, SIZE]} />
      <meshStandardMaterial map={map} roughness={0.45} metalness={0} />
    </mesh>
  );
}
