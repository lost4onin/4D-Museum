'use client';

import { PerformanceMonitor } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import type * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { reducedMotion, sceneReadyStore } from '@/ui/stores';
import { lookUniforms } from '../materials';
import { skyUniforms } from '../Sky';
import { litFactor } from './dim';
import { bakeDuskEnvironment } from './environment';
import { dprFor, qualityFor, detectDevice, qualityStore } from './quality';

type Debug = { calls: number; triangles: number; programs: number; dpr: number; tier: string; firstFrameMs: number | null; envBakeMs: number | null; programNames: Record<string, number> };

/** How many compiled programs share each name, for the probe (a name that repeats means shader variants). */
function programNames(gl: THREE.WebGLRenderer): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of gl.info.programs ?? []) out[p.name] = (out[p.name] ?? 0) + 1;
  return out;
}

/** Time the environment bake took (ms), for the probe. */
let envBakeMs: number | null = null;

/**
 * The scene's look, once per canvas (`adaptive` = false leaves the pixel ratio alone, for a secondary canvas): the baked dusk environment, the shared shader clock, and the adaptive pixel
 * ratio (the performance monitor lowers it on a struggling GPU, and gives up to the mobile tier if it keeps failing).
 * Outside production it also exposes `window.__museumDebug()` with the last frame's draw calls.
 */
export function LookSetup({ adaptive = true }: Readonly<{ adaptive?: boolean }>) {
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  const setDpr = useThree((s) => s.setDpr);

  // The first frame is drawn before the environment is baked: the bake (PMREM) is deferred to the next idle moment.
  const [drawn, setDrawn] = useState(false);
  const first = useRef(false);

  useEffect(() => {
    if (!drawn || typeof gl.capabilities === 'undefined') return;
    let env: ReturnType<typeof bakeDuskEnvironment> | null = null;
    const { scene } = get();
    const bake = () => {
      const t0 = performance.now();
      env = bakeDuskEnvironment(gl, qualityStore.get().tier === 'mobile' ? 64 : 128);
      envBakeMs = performance.now() - t0;
      scene.environment = env;
      scene.environmentIntensity = SCENE.render.envIntensity;
    };
    const id = window.setTimeout(bake, 120);
    return () => {
      window.clearTimeout(id);
      if (!env) return;
      scene.environment = null;
      env.dispose();
    };
  }, [drawn, gl, get]);

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return;
    const w = window as unknown as { __museumDebug?: () => Debug };
    w.__museumDebug = () => ({
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
      programs: gl.info.programs?.length ?? 0,
      dpr: gl.getPixelRatio(),
      tier: qualityStore.get().tier,
      firstFrameMs: sceneReadyStore.get().firstFrameMs,
      envBakeMs,
      programNames: programNames(gl),
    });
    return () => {
      delete w.__museumDebug;
    };
  }, [gl]);

  const reduced = reducedMotion();
  useFrame((state) => {
    if (!first.current) {
      first.current = true;
      if (adaptive) sceneReadyStore.set({ ready: true, firstFrameMs: Math.round(performance.now()) });
      setDrawn(true);
    }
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
