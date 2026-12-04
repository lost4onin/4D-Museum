'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect } from 'react';
import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';
import { toThreeZ } from '@/lib/scene/projection';
import { cameraD } from '@/lib/scroll/scroll';
import { scrollStore, viewportStore } from '@/ui/stores';
import { sceneRefs } from './registry';

const targetZ = () => toThreeZ(cameraD(scrollStore.get().p, viewportStore.get().hinge));

function syncFov(camera: THREE.PerspectiveCamera) {
  const { vfov } = viewportStore.get();
  if (camera.fov !== vfov) {
    camera.fov = vfov;
    camera.updateProjectionMatrix();
  }
}

/** Level camera at eye height, looking down the road; scroll drives its distance, damped. */
export function CameraRig() {
  const camera = useThree((s) => s.camera);

  useLayoutEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    camera.position.set(0, 0, targetZ());
    camera.rotation.set(0, 0, 0);
    syncFov(camera);
    sceneRefs.camera = camera;
    return () => {
      sceneRefs.camera = null;
    };
  }, [camera]);

  useFrame((state, delta) => {
    const cam = state.camera;
    if (!(cam instanceof THREE.PerspectiveCamera)) return;
    cam.position.z = THREE.MathUtils.damp(cam.position.z, targetZ(), SCENE.scroll.dampLambda, Math.min(delta, 0.1));
    syncFov(cam);
  });

  return null;
}

/** Current camera distance along the road. */
export const camD = (camera: THREE.Camera) => -camera.position.z;
