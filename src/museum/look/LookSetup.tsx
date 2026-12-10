'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { SCENE } from '@/lib/scene/config';
import { reducedMotion } from '@/ui/stores';
import { lookUniforms } from '../materials';
import { skyUniforms } from '../Sky';
import { litFactor } from './dim';
import { bakeDuskEnvironment } from './environment';
import { dprFor, qualityFor, detectDevice, qualityStore } from './quality';

type Debug = { calls: number; triangles: number; programs: number; dpr: number; tier: string };

/**
 * The scene's look, once per canvas (`adaptive` = false leaves the pixel ratio alone, for a secondary canvas): the baked dusk environment, the shared shader clock, and the adaptive pixel
 * ratio (the performance monitor lowers it on a struggling GPU, and gives up to the mobile tier if it keeps failing).
 * Outside production it also exposes `window.__museumDebug()` with the last frame's draw calls.
 */
export function LookSetup({ adaptive = true }: Readonly<{ adaptive?: boolean }>) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const setDpr = useThree((s) => s.setDpr);

  useEffect(() => {
    if (typeof gl.capabilities === 'undefined') return;
    const env = bakeDuskEnvironment(gl);
    const { scene } = get();
    scene.environment = env;
    scene.environmentIntensity = SCENE.render.envIntensity;
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, get]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return;
    const w = window as unknown as { __museumDebug?: () => Debug };
    w.__museumDebug = () => ({
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      programs: gl.info.programs?.length ?? 0,
      dpr: gl.getPixelRatio(),
      tier: qualityStore.get().tier,
    });
    return () => {
      delete w.__museumDebug;
    };
  }, [gl]);

  const reduced = reducedMotion();
  useFrame((state) => {
    lookUniforms.uTime.value = reduced ? 0 : state.clock.elapsedTime;
    state.scene.environmentIntensity = SCENE.render.envIntensity * litFactor(skyUniforms.uDim.value * 0.85);
  });

  if (!adaptive) return null;
  // Wide bounds and a short memory: the pixel ratio only ever steps down (never back up, which is what made it flicker
  // between 1 and 1.5), and two failed rounds give up to the mobile tier.
  return (
    <PerformanceMonitor
      bounds={() => [38, 58]}
      flipflops={2}
      onChange={({ factor }) => {
        const next = dprFor(factor, qualityStore.get().dprMax);
        if (next < gl.getPixelRatio()) setDpr(next);
      }}
      onFallback={() => {
        qualityStore.set(qualityFor({ ...detectDevice(), weakGpu: true }));
        setDpr(1);
      }}
    />
  );
}
