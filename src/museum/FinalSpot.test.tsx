import { extend, type Catalogue } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollStore } from '@/ui/stores';
import { FinalSpot } from './FinalSpot';
import { stage, unmountStages } from './r3fStage';
import { skyUniforms } from './Sky';

// R3F's ES build, as the app bundles it: its CommonJS build would load a second copy of three.js.
vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));
vi.mock('@react-three/drei', async () => ({ Html: (await import('@react-three/drei/web/Html.js')).Html }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Catalogue);

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    new Proxy({} as Record<string, unknown>, {
      get: (target, key) => (String(key) in target ? target[String(key)] : () => ({ addColorStop: () => {} })),
    })) as never);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await unmountStages();
  scrollStore.set({ p: 0 });
  vi.restoreAllMocks();
});

const opacity = (s: Awaited<ReturnType<typeof stage>>, name: string) =>
  ((s.state().scene.getObjectByName(name) as THREE.Mesh).material as THREE.Material).opacity;

describe('FinalSpot', () => {
  it('stays dark-free and plaque-free along the walk', async () => {
    const s = await stage(<FinalSpot />);
    await s.frame(0);
    await s.frame(2);
    expect(skyUniforms.uDim.value).toBe(0);
    expect(opacity(s, 'spot-beam')).toBe(0);
    expect(s.host.querySelector('.hint-plaque')).toBeNull();
  });

  it('darkens the museum over 1.2 s on arrival, lights the beam and the pool, and shows the plaque', async () => {
    const s = await stage(<FinalSpot />);
    scrollStore.set({ p: 0.97 });
    await s.frame(0);
    await s.frame(0.6);
    expect(skyUniforms.uDim.value).toBeGreaterThan(0.3);
    expect(skyUniforms.uDim.value).toBeLessThan(0.86);
    await s.frame(1.5);
    expect(skyUniforms.uDim.value).toBeCloseTo(0.86);
    expect(opacity(s, 'spot-beam')).toBeCloseTo(0.12 * 0.86);
    expect(opacity(s, 'spot-pool')).toBeCloseTo(0.85 * 0.86);
    expect(s.host.querySelector('.hint-plaque__title')).toHaveTextContent('Vérité ou intox ?');
  });

  it('lifts the dark when the visitor scrolls back, and clears the sky when removed', async () => {
    const s = await stage(<FinalSpot />);
    scrollStore.set({ p: 0.97 });
    await s.frame(0);
    await s.frame(1.5);
    scrollStore.set({ p: 0.5 });
    await s.frame(1.6);
    await s.frame(3);
    expect(skyUniforms.uDim.value).toBeCloseTo(0);
    expect(s.host.querySelector('.hint-plaque')).toBeNull();
    scrollStore.set({ p: 0.97 });
    await s.frame(3.1);
    await s.frame(5);
    await s.unmount();
    expect(skyUniforms.uDim.value).toBe(0);
  });
});
