'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { matCanvasScale } from '@/lib/landing/paint';
import { SCENE } from '@/lib/scene/config';
import { landingOpacity } from '@/lib/scroll/scroll';
import { reducedMotion, scrollStore, useStore, viewportStore } from '@/ui/stores';
import { camD } from './CameraRig';
import { paintLanding } from './paintLanding';

const MAT_LEN = SCENE.mat.to - SCENE.mat.from;

/** The walked distance (m) over which the page fades out once the walk starts: gone before it reaches the HUD. */
export const MAT_FADE_M = SCENE.mat.fadeM;

/** The page's opacity for the camera's distance since the walk began (0 at the drop's end): whole, then a quick fade. */
export function matOpacity(d: number): number {
  const t = Math.min(1, Math.max(0, d / MAT_FADE_M));
  return 1 - t * t * (3 - 2 * t);
}

/** Paints the DOM landing page into the mat's texture, unless the mat has gone by then. */
async function paintMat(map: THREE.Texture, alive: () => boolean) {
  await document.fonts?.ready;
  const page = document.querySelector<HTMLElement>('[data-landing-page]');
  if (!alive() || !page) return;
  await paintLanding(page, map.image as HTMLCanvasElement);
  if (alive()) map.needsUpdate = true;
}

/** The landing page lying flat at the start of the road (d 0 → 3.6), exactly where the DOM page lands. */
export function EntranceMat() {
  const { aspect } = useStore(viewportStore);
  const width = aspect * MAT_LEN;

  // A new canvas per aspect: a texture's size is fixed once it is uploaded.
  const texture = useMemo(() => {
    const h = window.innerHeight;
    const w = h * aspect;
    const scale = matCanvasScale(w, h);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const g = canvas.getContext('2d');
    if (g) {
      g.fillStyle = SCENE.floor.color;
      g.fillRect(0, 0, canvas.width, canvas.height);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [aspect]);

  const material = useRef<THREE.MeshBasicMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);

  useFrame(({ camera }) => {
    // The walk starts `hinge` metres before the mat: measure the fade from there.
    const o = matOpacity(camD(camera) + viewportStore.get().hinge);
    if (material.current) material.current.opacity = o;
    // Reduced motion: the DOM page stays until it hands over; the mat shows only once it is gone (no double landing).
    const domShown = reducedMotion() && landingOpacity(scrollStore.get().p, true) > 0;
    if (mesh.current) mesh.current.visible = o > 0.002 && !domShown;
  });

  useEffect(() => {
    const map = material.current?.map;
    if (!map) return;
    let alive = true;
    void paintMat(map, () => alive);
    return () => {
      alive = false;
      map.dispose();
    };
  }, [texture]);

  return (
    <mesh ref={mesh} rotation-x={-Math.PI / 2} position={[0, SCENE.floorY + 0.003, -(SCENE.mat.from + MAT_LEN / 2)]}>
      <planeGeometry args={[width, MAT_LEN]} />
      {/* Like the road: 3 mm is not enough to beat the floor's depth everywhere (phones view it steeply). */}
      <meshBasicMaterial ref={material} map={texture} toneMapped={false} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  );
}
