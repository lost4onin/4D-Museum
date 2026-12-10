'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { toThreeZ } from '@/lib/scene/projection';
import { settle, springStep, springStepCapped } from '@/lib/scene/spring';
import { cameraD } from '@/lib/scroll/scroll';
import { reducedMotion, scrollStore, viewportStore } from '@/ui/stores';
import { cameraStore, frameAt, travelStore } from '@/ui/travel/travelStore';
import { sceneRefs } from './registry';

const targetZ = () => toThreeZ(cameraD(scrollStore.get().p, viewportStore.get().hinge));

function syncFov(camera: THREE.PerspectiveCamera) {
  const { vfov } = viewportStore.get();
  if (camera.fov !== vfov) {
    camera.fov = vfov;
    camera.updateProjectionMatrix();
  }
}

/**
 * One frame of the walk's camera toward `goal` (three.js z): a critically damped spring capped at `camera.maxSpeed`,
 * so consecutive wheel notches blend into one glide and a fling cruises, then stops softly. With reduced motion, a
 * short spring without a cap. Jumps longer than `snapBeyond` (a key press to the end, a link) cut instead of racing.
 */
export function stepCamera(z: number, v: number, goal: number, dt: number, reduced: boolean) {
  const { halflife, halflifeReduced, maxSpeed, snapBeyond } = SCENE.camera;
  if (Math.abs(goal - z) > snapBeyond) return { x: goal, v: 0 };
  const s = reduced
    ? springStep(z, v, goal, halflifeReduced, dt)
    : springStepCapped(z, v, goal, halflife, dt, maxSpeed);
  return settle(s, goal);
}

/** The main canvas's renderer, for the dev draw-call probe (the flight layer has its own canvas). */
export const mainRenderer: { gl: THREE.WebGLRenderer | null } = { gl: null };

/** Publishes the camera's distance for the HUD, only when it moved. */
function publishD(d: number) {
  const prev = cameraStore.get();
  if (!prev || Math.abs(prev.d - d) > 1e-3) cameraStore.set({ d });
}

/** Level camera at eye height, looking down the road; scroll drives its distance through a spring. */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const velocity = useRef(0);
  const reduced = useMemo(() => reducedMotion(), []);

  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.position.set(0, 0, targetZ());
    camera.rotation.set(0, 0, 0);
    velocity.current = 0;
    syncFov(camera);
    sceneRefs.camera = camera;
    mainRenderer.gl = gl;
    return () => {
      sceneRefs.camera = null;
      mainRenderer.gl = null;
      cameraStore.set(null);
    };
  }, [camera, gl]);

  useFrame((state, delta) => {
    const cam = state.camera;
    if (!(cam instanceof THREE.PerspectiveCamera)) return;
    // A travel under way drives the camera and the exposure; afterwards the spring takes over from where it is.
    const tr = travelStore.get();
    const frame = tr ? frameAt(tr, performance.now()) : null;
    if (frame?.d != null) {
      cam.position.z = toThreeZ(frame.d);
      velocity.current = 0;
    } else {
      const s = stepCamera(cam.position.z, velocity.current, targetZ(), Math.min(delta, 0.1), reduced);
      cam.position.z = s.x;
      velocity.current = s.v;
    }
    state.gl.toneMappingExposure = SCENE.render.exposure * (frame?.exposure ?? 1);
    publishD(camD(cam));
    syncFov(cam);
  });

  return null;
}

/** Current camera distance along the road. */
export const camD = (camera: THREE.Camera) => -camera.position.z;
