'use client';

import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { SCENE } from '@/lib/scene/config';
import { QUARTZ_REPEAT_M, quartzTexture } from './textures';

const SIZE = 600;

/** Infinite-looking white quartz esplanade, 1.5 m blocks; a touch below white so tone mapping keeps its bevels. */
export function QuartzFloor() {
  const gl = useThree((s) => s.gl);
  const map = useMemo(() => {
    const tex = quartzTexture();
    tex.repeat.set(SIZE / QUARTZ_REPEAT_M, SIZE / QUARTZ_REPEAT_M);
    const max = gl.capabilities?.getMaxAnisotropy?.();
    if (max) tex.anisotropy = max;
    return tex;
  }, [gl]);

  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, SCENE.floorY, -SIZE / 2 + 40]}>
      <planeGeometry args={[SIZE, SIZE]} />
      <meshStandardMaterial map={map} color="#ECE5D6" roughness={0.42} metalness={0} envMapIntensity={0.8} dithering />
    </mesh>
  );
}
