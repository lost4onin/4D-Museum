'use client';

import { useCallback } from 'react';
import type { DirectionalLight, HemisphereLight } from 'three';
import { lightsStore } from '@/ui/stores';

/** Full intensities, before the arrival darkens them. The environment map does most of the soft lighting. */
export const LIGHT_BASE = { hemi: 0.5, dir: 2.2, fill: 0.7 };

/** The front fill light, dimmed with the others on arrival. */
export const lookLights: { fill: DirectionalLight | null } = { fill: null };

/**
 * Dusk light: a weak sky fill, a warm key from high up toward the horizon glow (columns get a lit and a shaded side,
 * gold catches a rim), and a soft cool fill from behind the visitor so the faces of the works stay readable.
 */
export function Lights() {
  const hemiRef = useCallback((hemi: HemisphereLight | null) => {
    lightsStore.set((prev) => ({ ...prev, hemi }));
  }, []);
  const dirRef = useCallback((dir: DirectionalLight | null) => {
    lightsStore.set((prev) => ({ ...prev, dir }));
  }, []);
  const fillRef = useCallback((fill: DirectionalLight | null) => {
    lookLights.fill = fill;
  }, []);

  return (
    <>
      <hemisphereLight ref={hemiRef} args={['#DDEBFF', '#E9E4DA', LIGHT_BASE.hemi]} />
      <directionalLight ref={dirRef} color="#FFDDB0" position={[-6, 9, -5]} intensity={LIGHT_BASE.dir} />
      <directionalLight ref={fillRef} color="#E4F0FF" position={[4, 5, 10]} intensity={LIGHT_BASE.fill} />
    </>
  );
}
