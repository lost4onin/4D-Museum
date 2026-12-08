import { extend, type Catalogue } from '@react-three/fiber';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCENE } from '@/lib/scene/config';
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
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(async () => {
  await unmountStages();
  scrollStore.set({ p: 0 });
  vi.restoreAllMocks();
});

const A = SCENE.arrival;
const beamLevel = (s: Awaited<ReturnType<typeof stage>>) =>
  ((s.state().scene.getObjectByName('spot-beam') as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uLevel.value;
const spots = (s: Awaited<ReturnType<typeof stage>>) => {
  const found: THREE.SpotLight[] = [];
  s.state().scene.traverse((o) => {
    if (o instanceof THREE.SpotLight) found.push(o);
  });
  return found;
};

describe('FinalSpot', () => {
  it('stays dark-free and plaque-free along the walk', async () => {
    const s = await stage(<FinalSpot />);
    await s.frame(0);
    await s.frame(2);
    expect(skyUniforms.uDim.value).toBe(0);
    expect(beamLevel(s)).toBe(0);
    expect(spots(s).every((l) => l.intensity === 0)).toBe(true);
    expect(s.host.querySelector('.hint-plaque')).toBeNull();
  });

  it('dims the museum first, then opens the spot, its beam and its rim light, and shows the plaque', async () => {
    const s = await stage(<FinalSpot />);
    scrollStore.set({ p: 0.97 });
    await s.frame(0);
    await s.frame(A.easeSeconds / 2);
    expect(skyUniforms.uDim.value).toBeGreaterThan(0.3);
    expect(skyUniforms.uDim.value).toBeLessThan(0.86);
    expect(beamLevel(s)).toBe(0);
    await s.frame(A.easeSeconds + 0.1);
    expect(skyUniforms.uDim.value).toBeCloseTo(0.86);
    expect(beamLevel(s)).toBe(0);
    await s.frame(A.easeSeconds + A.spotDelay + A.spotRamp + 0.1);
    expect(beamLevel(s)).toBeCloseTo(1);
    expect(spots(s).every((l) => l.intensity > 0)).toBe(true);
    expect(s.state().scene.getObjectByName('spot-pool')).toBeUndefined();
    expect(s.state().scene.getObjectByName('spot-ring')!.visible).toBe(true);
    expect(s.host.querySelector('.hint-plaque__title')).toHaveTextContent('Vérité ou intox ?');
  });

  it('closes the spot and lifts the dark when the visitor scrolls back, and clears the sky when removed', async () => {
    const s = await stage(<FinalSpot />);
    scrollStore.set({ p: 0.97 });
    await s.frame(0);
    await s.frame(4);
    scrollStore.set({ p: 0.5 });
    await s.frame(4.1);
    await s.frame(4.1 + A.spotOff + 0.05);
    expect(beamLevel(s)).toBe(0);
    await s.frame(8);
    expect(skyUniforms.uDim.value).toBeCloseTo(0);
    expect(s.host.querySelector('.hint-plaque')).toBeNull();
    scrollStore.set({ p: 0.97 });
    await s.frame(8.1);
    await s.frame(12);
    await s.unmount();
    expect(skyUniforms.uDim.value).toBe(0);
  });
});
