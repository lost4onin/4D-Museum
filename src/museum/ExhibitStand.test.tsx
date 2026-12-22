import { extend, type Catalogue } from '@react-three/fiber';
import type { ReactNode } from 'react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FutureEffect } from './FutureEffect';
import { ITEM_TOP, ItemMesh } from './ItemMesh';
import { GOLD_LEAF, lookUniforms } from './materials';
import { stage as mount, unmountStages, type Stage } from './r3fStage';
import { paintingTexture } from './textures';

// R3F's ES build, as the app bundles it: its CommonJS build would load a second copy of three.js.
vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));
vi.mock('@react-three/drei', async () => ({
  Html: (await import('@react-three/drei/web/Html.js')).Html,
  Billboard: (await import('@react-three/drei/core/Billboard.js')).Billboard,
}));
vi.mock('./textures', async (importOriginal) => {
  const real = await importOriginal<typeof import('./textures')>();
  return { ...real, paintingTexture: vi.fn(real.paintingTexture) };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// As <Canvas> does: every three.js class becomes a JSX element.
extend(THREE as unknown as Catalogue);

/** The camera sits at d = 0. */
const stage = (node: ReactNode) => mount(node, { camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 300) });

const warn = console.warn;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    new Proxy({} as Record<string, unknown>, {
      get: (target, key) => (String(key) in target ? target[String(key)] : () => ({ addColorStop: () => {} })),
    })) as never);
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('THREE.Clock')) warn(...args);
  });
});

afterEach(async () => {
  await unmountStages();
  vi.restoreAllMocks();
  vi.mocked(paintingTexture).mockClear();
  delete (window as { matchMedia?: unknown }).matchMedia;
  document.body.innerHTML = '';
});

function meshesOf(root: THREE.Object3D) {
  const found: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) found.push(o);
  });
  return found;
}

const geometryType = (m: THREE.Mesh) => m.geometry.type;
const materialOf = (m: THREE.Mesh) => m.material as THREE.MeshStandardMaterial;

describe('ItemMesh', () => {
  const item = async (node: ReactNode) => meshesOf((await stage(node)).state().scene);

  it('carves a marble bust on a darker base', async () => {
    const parts = await item(<ItemMesh kind="sculpture" />);
    expect(parts.map(geometryType)).toEqual(['BoxGeometry', 'CylinderGeometry', 'CylinderGeometry', 'SphereGeometry']);
    expect(materialOf(parts[0]).color.getHexString()).toBe('bebbb5');
    expect(materialOf(parts[3]).color.getHexString()).toBe('e9e4d8');
    expect(parts[3].position.y).toBeCloseTo(0.92);
    expect(materialOf(parts[3]).transparent).toBe(false);
  });

  it('fades a souvenir from the future to the given opacity', async () => {
    const parts = await item(<ItemMesh kind="sculpture" opacity={0.8} />);
    expect(parts.every((m) => materialOf(m).transparent && Math.abs(materialOf(m).opacity - 0.8) < 1e-9)).toBe(true);
  });

  it('hangs painting canvas A in a gold frame unless told otherwise', async () => {
    const parts = await item(<ItemMesh kind="painting" />);
    expect(paintingTexture).toHaveBeenCalledWith('A');
    const canvas = parts.find((m) => geometryType(m) === 'PlaneGeometry') as THREE.Mesh;
    expect(materialOf(canvas).map).toBeInstanceOf(THREE.CanvasTexture);
    expect(materialOf(canvas).transparent).toBe(false);
    expect(parts.filter((m) => materialOf(m).color.getHexString() === GOLD_LEAF.slice(1).toLowerCase())).toHaveLength(2);
  });

  it('dims a future painting canvas to 75 %', async () => {
    const parts = await item(<ItemMesh kind="painting" canvas="C" opacity={0.8} />);
    expect(paintingTexture).toHaveBeenCalledWith('C');
    const canvas = parts.find((m) => geometryType(m) === 'PlaneGeometry') as THREE.Mesh;
    expect(materialOf(canvas).transparent).toBe(true);
    expect(materialOf(canvas).opacity).toBeCloseTo(0.75);
  });

  it('sets an ice gem in a gold mount', async () => {
    const [mount, stone] = await item(<ItemMesh kind="gem" />);
    expect(geometryType(mount)).toBe('ConeGeometry');
    expect(geometryType(stone)).toBe('IcosahedronGeometry');
    expect(materialOf(stone).opacity).toBeCloseTo(0.85);
  });

  it('casts the logo in one gold', async () => {
    const [ring, bar] = await item(<ItemMesh kind="logo" />);
    expect(geometryType(ring)).toBe('TorusGeometry');
    expect(bar.material).toBe(ring.material);
  });

  it('builds the final lens: a gold ring, an ice lens, a prism, four rays and a cloud of particles', async () => {
    const s = await stage(<ItemMesh kind="lens" />);
    const parts = meshesOf(s.state().scene);
    const rays = parts.filter((m) => geometryType(m) === 'BoxGeometry');
    expect(rays.map((m) => m.position.x)).toEqual([-0.5, 0.55, 0.55, 0.55]);
    expect(rays.map((m) => m.rotation.z)).toEqual([-0.08, 0.14, 0, -0.14]);
    const prism = parts.find((m) => geometryType(m) === 'ConeGeometry') as THREE.Mesh;
    expect(materialOf(prism).toneMapped).toBe(false);
    expect(materialOf(prism).opacity).toBeCloseTo(0.35);
    let cloud: THREE.Points | undefined;
    s.state().scene.traverse((o) => {
      if (o instanceof THREE.Points) cloud = o;
    });
    const pos = (cloud as THREE.Points).geometry.attributes.position;
    expect(pos.count).toBe(40);
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      expect(r).toBeGreaterThanOrEqual(0.7 - 1e-6);
      expect(r).toBeLessThan(1.7);
      expect(Math.abs(pos.getZ(i))).toBeLessThanOrEqual(0.2 + 1e-6);
    }
  });

  it('tells the label how tall each item is', () => {
    expect(ITEM_TOP).toEqual({ sculpture: 1.2, painting: 1.2, gem: 1.05, logo: 1.05, lens: 1.35, model: 1.2 });
  });
});

describe('FutureEffect', () => {
  const flakes = (s: Stage) => {
    let points: THREE.Points | undefined;
    s.state().scene.traverse((o) => {
      if (o instanceof THREE.Points) points = o;
    });
    return points as THREE.Points;
  };

  it('spreads 14 soft flakes over the item, animated on the GPU from the shared clock', async () => {
    const s = await stage(<FutureEffect height={1.2} seed={2031} reduced={false} />);
    const points = flakes(s);
    const pos = Array.from(points.geometry.attributes.position.array);
    expect(pos).toHaveLength(42);
    for (let i = 0; i < 14; i++) {
      expect(Math.abs(pos[i * 3])).toBeLessThanOrEqual(0.45);
      expect(pos[i * 3 + 1]).toBeGreaterThanOrEqual(1.2 * 0.3);
      expect(pos[i * 3 + 1]).toBeLessThanOrEqual(1.2 * 0.95);
    }
    const material = points.material as THREE.ShaderMaterial;
    expect(material.uniforms.uTime).toBe(lookUniforms.uTime);
    expect(material.uniforms.uMotion.value).toBe(1);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    await s.frame(1);
    expect(Array.from(points.geometry.attributes.position.array)).toEqual(pos);
  });

  it('holds the flakes still with reduced motion, and draws no box behind the item', async () => {
    const s = await stage(<FutureEffect height={1.2} seed={2031} reduced />);
    expect((flakes(s).material as THREE.ShaderMaterial).uniforms.uMotion.value).toBe(0);
    expect(meshesOf(s.state().scene)).toHaveLength(0);
  });
});
