'use client';

import { useCallback } from 'react';
import type { DirectionalLight, HemisphereLight } from 'three';
import { lightsStore } from '@/ui/stores';

/** Full intensities, before the arrival darkens them. */
export const LIGHT_BASE = { hemi: 2.6, dir: 0.9 };

/** Soft dusk light: ice sky, quartz bounce, and a key light from behind the visitor. */
export function Lights() {
  const hemiRef = useCallback((hemi: HemisphereLight | null) => {
    lightsStore.set((prev) => ({ ...prev, hemi }));
  }, []);
  const dirRef = useCallback((dir: DirectionalLight | null) => {
    lightsStore.set((prev) => ({ ...prev, dir }));
  }, []);

  return (
    <>
      <hemisphereLight ref={hemiRef} args={['#FFFFFF', '#DCE9EE', LIGHT_BASE.hemi]} />
      <directionalLight ref={dirRef} position={[4, 10, 12]} intensity={LIGHT_BASE.dir} />
    </>
  );
}
