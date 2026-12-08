import { extend, type Catalogue } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { scrollStore, viewportStore } from '@/ui/stores';
import { CameraRig, camD, stepCamera } from './CameraRig';
import { stage, unmountStages } from './r3fStage';

vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Catalogue);

const hingeZ = () => viewportStore.get().hinge;

afterEach(async () => {
  await unmountStages();
  scrollStore.set({ p: 0 });
  viewportStore.set(viewportScene(1440, 900));
});

describe('stepCamera', () => {
  it('starts with a finite acceleration and lands without overshoot', () => {
    let s = stepCamera(0, 0, -5, 1 / 60, false);
    // Exponential damping (λ = 4) would start at 20 m/s; the spring starts gently.
    expect(Math.abs(s.v)).toBeLessThan(5);
    for (let i = 0; i < 120; i++) {
      s = stepCamera(s.x, s.v, -5, 1 / 60, false);
      expect(s.x).toBeGreaterThanOrEqual(-5 - 1e-9);
    }
    expect(s.x).toBeCloseTo(-5, 3);
  });

  it('caps the speed of a fling', () => {
    let s = { x: 0, v: 0 };
    for (let i = 0; i < 30; i++) {
      s = stepCamera(s.x, s.v, -18, 1 / 60, false);
      expect(Math.abs(s.v)).toBeLessThanOrEqual(SCENE.camera.maxSpeed + 1e-9);
    }
  });

  it('cuts very long jumps instead of racing through them', () => {
    expect(stepCamera(0, 0, -30, 1 / 60, false)).toEqual({ x: -30, v: 0 });
  });

  it('follows faster, uncapped, with reduced motion', () => {
    const calm = stepCamera(0, 0, -10, 0.1, true);
    const full = stepCamera(0, 0, -10, 0.1, false);
    expect(Math.abs(calm.x)).toBeGreaterThan(Math.abs(full.x));
  });
});

describe('CameraRig', () => {
  it('starts level at eye height, a hinge distance before the landing', async () => {
    const s = await stage(<CameraRig />);
    const camera = s.state().camera as THREE.PerspectiveCamera;
    expect(camera.position.toArray()).toEqual([0, 0, expect.closeTo(3.118, 3)]);
    expect(camera.rotation.toArray().slice(0, 3)).toEqual([0, 0, 0]);
    expect(camera.fov).toBe(60);
    expect(camD(camera)).toBeCloseTo(-3.118, 3);
  });

  it('widens the lens on a portrait screen, also on a later resize', async () => {
    viewportStore.set(viewportScene(390, 844));
    const s = await stage(<CameraRig />);
    expect((s.state().camera as THREE.PerspectiveCamera).fov).toBeCloseTo(109.15, 1);
    viewportStore.set(viewportScene(1440, 900));
    await s.frame(0.016);
    expect((s.state().camera as THREE.PerspectiveCamera).fov).toBe(60);
  });

  it('springs toward the scrolled distance', async () => {
    const s = await stage(<CameraRig />);
    const camera = s.state().camera;
    scrollStore.set({ p: 0.2 });
    const target = -(-hingeZ() + ((0.2 - 0.12) / 0.8) * (42.5 + hingeZ()));
    await s.frame(0.016);
    const first = camera.position.z;
    expect(first).toBeLessThan(hingeZ());
    expect(first).toBeGreaterThan(target);
    for (let t = 1; t < 120; t++) await s.frame(0.016 + t / 60);
    expect(camera.position.z).toBeCloseTo(target, 3);
  });

  it('leaves a camera without perspective alone', async () => {
    const camera = new THREE.OrthographicCamera();
    const s = await stage(<CameraRig />, { camera });
    scrollStore.set({ p: 0.5 });
    await s.frame(1);
    expect(camera.position.toArray()).toEqual([0, 0, 0]);
  });
});
