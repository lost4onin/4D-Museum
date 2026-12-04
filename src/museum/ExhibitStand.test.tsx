import { act, extend, type Catalogue } from '@react-three/fiber';
import { createRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { layoutExhibits, type PlacedExhibit } from '@/lib/layout/exhibits';
import { SCENE } from '@/lib/scene/config';
import { bobOffset, hoverAngle } from '@/lib/scene/motion';
import { flightStore, hoverStore } from '@/ui/stores';
import { Column } from './Column';
import { ExhibitStand } from './ExhibitStand';
import { Exhibits } from './Exhibits';
import { FutureEffect } from './FutureEffect';
import { GroundRing } from './GroundRing';
import { ItemLabel } from './ItemLabel';
import { ITEM_TOP, ItemMesh } from './ItemMesh';
import { FLOOR_CLIP } from './materials';
import { stage as mount, unmountStages, type Stage } from './r3fStage';
import { itemRefs } from './registry';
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

const exhibit = (over: Partial<Exhibit> = {}): Exhibit => ({
  id: 'crispr-cas9',
  year: 2012,
  kind: 'gem',
  title: 'CRISPR-Cas9',
  summary: '',
  where: '',
  who: '',
  story: '',
  whyItMatters: '',
  future: false,
  ...over,
});

const placed = (d: number, over?: Partial<Exhibit>): PlacedExhibit => ({ exhibit: exhibit(over), x: -4.6, d, side: -1 });

const ITEM_BASE = SCENE.column.height + SCENE.float.height;

/** The stand's moving parts, found from the item it registers for the click flight. */
function standParts(id = 'crispr-cas9') {
  const item = itemRefs.get(id) as THREE.Group;
  const stand = item.parent as THREE.Group;
  const outer = stand.parent as THREE.Group;
  const glow = outer.getObjectByName('glow') as THREE.Mesh;
  const ring = glow.parent as THREE.Group;
  const shadow = stand.children.find((c) => (c as THREE.Mesh).geometry instanceof THREE.CircleGeometry) as THREE.Mesh;
  const opacity = (m: THREE.Mesh) => (m.material as THREE.Material).opacity;
  return { item, stand, outer, ring, glowOpacity: () => opacity(glow), shadowOpacity: () => opacity(shadow) };
}

function meshesOf(root: THREE.Object3D) {
  const found: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) found.push(o);
  });
  return found;
}

const geometryType = (m: THREE.Mesh) => m.geometry.type;
const materialOf = (m: THREE.Mesh) => m.material as THREE.MeshStandardMaterial;
const reduceMotion = () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
};

describe('Exhibits', () => {
  it('stands every exhibit of the collection at its place along the road', async () => {
    await stage(<Exhibits />);
    for (const p of layoutExhibits(EXHIBITS)) {
      const outer = itemRefs.get(p.exhibit.id)?.parent?.parent;
      expect(outer?.position.toArray()).toEqual([p.x, 0, -p.d]);
    }
  });
});

describe('ExhibitStand', () => {
  it('stands at its distance and registers its item for the click flight until removed', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    expect(standParts().outer.position.toArray()).toEqual([-4.6, 0, -10]);
    expect(standParts().item.position.y).toBeCloseTo(ITEM_BASE);
    await s.unmount();
    expect(itemRefs.has('crispr-cas9')).toBe(false);
  });

  it('raises a near column fully and closes its opening in the ground', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { stand, ring, glowOpacity } = standParts();
    expect(stand.visible).toBe(true);
    expect(stand.position.y).toBeCloseTo(SCENE.floorY);
    expect(ring.visible).toBe(false);
    expect(glowOpacity()).toBeCloseTo(0);
  });

  it('keeps a far column under the quartz, its opening glowing', async () => {
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(0);
    const { stand, ring, glowOpacity } = standParts();
    expect(stand.visible).toBe(false);
    expect(stand.position.y).toBeCloseTo(SCENE.floorY - SCENE.column.sinkDepth);
    expect(ring.visible).toBe(true);
    expect(glowOpacity()).toBeCloseTo(0.5);
  });

  it('half-raises a column midway through the emergence band', async () => {
    const s = await stage(<ExhibitStand placed={placed(21.5)} />);
    await s.frame(0);
    const { stand, glowOpacity } = standParts();
    expect(stand.visible).toBe(true);
    expect(stand.position.y).toBeCloseTo(SCENE.floorY - SCENE.column.sinkDepth / 2);
    expect(glowOpacity()).toBeCloseTo(0.25);
  });

  it('bobs the item over its column, its shadow fading as it rises', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    const phase = (2012 % 3) * 0.9;
    await s.frame(3.75 - phase);
    expect(bobOffset(3.75, false)).toBeCloseTo(0.06);
    expect(standParts().item.position.y).toBeCloseTo(ITEM_BASE + 0.06);
    expect(standParts().shadowOpacity()).toBeCloseTo(0.14);
  });

  it('keeps every column up and every item still with reduced motion', async () => {
    reduceMotion();
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(1.95);
    const { stand, item, ring, shadowOpacity } = standParts();
    expect(stand.visible).toBe(true);
    expect(stand.position.y).toBeCloseTo(SCENE.floorY);
    expect(ring.visible).toBe(false);
    expect(item.position.y).toBeCloseTo(ITEM_BASE);
    expect(shadowOpacity()).toBeCloseTo(0.28);
  });

  it('shows its plaque once the column is up ahead, and hides it once passed', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    expect(s.host.querySelector('.item-label')).toBeNull();
    await s.frame(0.1);
    expect(s.host.querySelector('.item-label__year')).toHaveTextContent('2012');
    expect(s.host.querySelector('.item-label__title')).toHaveTextContent('CRISPR-Cas9');
    s.state().camera.position.z = -10.2;
    await s.frame(0.2);
    expect(s.host.querySelector('.item-label')).toBeNull();
  });

  it('shows a souvenir from the future fading, with flakes drifting off it', async () => {
    const s = await stage(<ExhibitStand placed={placed(10, { id: 'futur', year: 2031, future: true })} />);
    await s.frame(0.1);
    const { item } = standParts('futur');
    expect(item.children.some((c) => c instanceof THREE.Points)).toBe(true);
    const stone = meshesOf(item).find((m) => geometryType(m) === 'IcosahedronGeometry') as THREE.Mesh;
    expect(materialOf(stone).opacity).toBeCloseTo(0.85 * 0.8);
    expect(s.host.querySelector('.item-label--future .item-label__tag')).toHaveTextContent('FUTUR');
  });
});

describe('ExhibitStand interaction', () => {
  type Handlers = Record<string, (e: unknown) => void>;
  const handlers = (o: THREE.Object3D) => (o as unknown as { __r3f: { handlers: Handlers } }).__r3f.handlers;
  const event = { stopPropagation: () => {} };
  const orbit = (s: Stage) => s.state().scene.getObjectByName('hover-orbit');

  beforeEach(() => {
    hoverStore.set(null);
    flightStore.set({ status: 'idle' });
    document.body.style.cursor = '';
  });

  it('turns a raised item once per 6 s under the pointer, ringed in gold, its plaque grown', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item } = standParts();
    await act(async () => handlers(item).onPointerOver(event));
    expect(hoverStore.get()).toBe('crispr-cas9');
    expect(document.body.style.cursor).toBe('pointer');
    expect(orbit(s)).toBeDefined();
    for (let t = 0.1; t <= 1.55; t += 0.1) await s.frame(t);
    expect(item.rotation.y).toBeCloseTo(hoverAngle(1.5), 1);
    expect(s.host.querySelector('.item-label')).toHaveClass('item-label--hover');
  });

  it('turns back to face the visitor once the pointer leaves', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item } = standParts();
    await act(async () => handlers(item).onPointerOver(event));
    for (let t = 0.1; t <= 1.05; t += 0.1) await s.frame(t);
    await act(async () => handlers(item).onPointerOut(event));
    expect(hoverStore.get()).toBeNull();
    expect(document.body.style.cursor).toBe('');
    for (let t = 1.1; t <= 4.05; t += 0.1) await s.frame(t);
    expect(item.rotation.y).toBe(0);
    expect(orbit(s)).toBeUndefined();
  });

  it('ignores the pointer on a column still under the quartz', async () => {
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(0);
    const { item } = standParts();
    await act(async () => handlers(item).onPointerOver(event));
    await act(async () => handlers(item).onClick(event));
    expect(hoverStore.get()).toBeNull();
    expect(flightStore.get()).toEqual({ status: 'idle' });
  });

  it('keeps a hovered item still with reduced motion', async () => {
    reduceMotion();
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item } = standParts();
    await act(async () => handlers(item).onPointerOver(event));
    for (let t = 0.1; t <= 1.05; t += 0.1) await s.frame(t);
    expect(item.rotation.y).toBe(0);
  });

  it('sends the item off on a click, leaving an ice glow on the empty column', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item, stand } = standParts();
    await act(async () => handlers(item).onPointerOver(event));
    await act(async () => handlers(item).onClick(event));
    expect(flightStore.get()).toMatchObject({ status: 'flyingIn', id: 'crispr-cas9' });
    expect(hoverStore.get()).toBeNull();
    expect(item.visible).toBe(false);
    const ice = stand.children.find((c) => (c as THREE.Mesh).material instanceof THREE.MeshBasicMaterial && (c as THREE.Mesh).geometry instanceof THREE.CircleGeometry && c.position.y > 1);
    expect(ice).toBeDefined();
    await act(async () => handlers(item).onPointerOver(event));
    expect(hoverStore.get()).toBeNull();
  });

  it('drops the hover when another exhibit is being looked at', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    await act(async () => handlers(standParts().item).onPointerOver(event));
    await act(async () => flightStore.set({ status: 'open', id: 'autre', startedAt: 0 }));
    await s.frame(0.1);
    expect(hoverStore.get()).toBeNull();
    expect(standParts().item.visible).toBe(true);
  });
});

describe('GroundRing', () => {
  it('opens a gold-rimmed hole in the quartz with a glow above it', async () => {
    const ref = createRef<THREE.Group>();
    await stage(<GroundRing ref={ref} />);
    const group = ref.current as THREE.Group;
    expect(group.position.y).toBeCloseTo(SCENE.floorY + 0.012);
    expect(group.rotation.x).toBeCloseTo(-Math.PI / 2);
    const [hole, rim, glow] = group.children as THREE.Mesh[];
    expect((hole.geometry as THREE.CircleGeometry).parameters.radius).toBeCloseTo(0.6);
    expect(materialOf(hole).opacity).toBeCloseTo(0.6);
    const ring = (rim.geometry as THREE.RingGeometry).parameters;
    expect([ring.innerRadius, ring.outerRadius]).toEqual([0.6, 0.64]);
    expect(materialOf(rim).color.getHexString()).toBe('ffa51f');
    expect(glow.name).toBe('glow');
    expect(materialOf(glow).blending).toBe(THREE.AdditiveBlending);
  });
});

describe('Column', () => {
  const column = async () => {
    const s = await stage(<Column />);
    const [marble, gold] = meshesOf(s.state().scene);
    return { marble, gold };
  };

  it('stands 2.2 m tall from its base, as wide as its abacus', async () => {
    const { marble, gold } = await column();
    marble.geometry.computeBoundingBox();
    const box = marble.geometry.boundingBox as THREE.Box3;
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(SCENE.column.height);
    expect(box.max.x).toBeCloseTo(SCENE.column.abacus / 2);
    gold.geometry.computeBoundingBox();
    expect(gold.geometry.boundingBox?.max.z).toBeCloseTo(0.465);
  });

  it('carves flutes 8 % deep into the top of the shaft', async () => {
    const { marble } = await column();
    const pos = marble.geometry.attributes.position;
    const radii: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      if (Math.abs(pos.getY(i) - 1.92) < 1e-4 && r > 0.1) radii.push(r);
    }
    expect(Math.max(...radii)).toBeCloseTo(0.27, 3);
    expect(Math.min(...radii)).toBeCloseTo(0.27 * 0.92, 3);
  });

  it('is white marble trimmed with gold, both cut at the floor', async () => {
    const { marble, gold } = await column();
    expect(materialOf(marble).color.getHexString()).toBe('eeece7');
    expect(materialOf(gold).color.getHexString()).toBe('ffa51f');
    expect(materialOf(marble).clippingPlanes).toBe(FLOOR_CLIP);
    expect(materialOf(gold).clippingPlanes).toBe(FLOOR_CLIP);
  });
});

describe('ItemMesh', () => {
  const item = async (node: ReactNode) => meshesOf((await stage(node)).state().scene);

  it('carves a marble bust on a darker base', async () => {
    const parts = await item(<ItemMesh kind="sculpture" />);
    expect(parts.map(geometryType)).toEqual(['BoxGeometry', 'CylinderGeometry', 'CylinderGeometry', 'SphereGeometry']);
    expect(materialOf(parts[0]).color.getHexString()).toBe('bebbb5');
    expect(materialOf(parts[3]).color.getHexString()).toBe('eeece7');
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
    expect(parts.filter((m) => materialOf(m).color.getHexString() === 'ffa51f')).toHaveLength(2);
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
    expect(materialOf(stone).flatShading).toBe(true);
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
  const flakesAt = async (s: Stage, t: number) => {
    await s.frame(t);
    let points: THREE.Points | undefined;
    s.state().scene.traverse((o) => {
      if (o instanceof THREE.Points) points = o;
    });
    return Array.from((points as THREE.Points).geometry.attributes.position.array);
  };

  it('drifts 16 flakes up off the item and starts them over every 4 s', async () => {
    const s = await stage(<FutureEffect height={1.2} seed={2031} reduced={false} />);
    const first = await flakesAt(s, 0.5);
    expect(first).toHaveLength(48);
    for (let i = 0; i < 16; i++) {
      expect(first[i * 3 + 2]).toBeCloseTo(0.05);
      expect(Math.abs(first[i * 3])).toBeLessThanOrEqual(0.53);
      expect(first[i * 3 + 1]).toBeGreaterThanOrEqual(1.2 * 0.35);
      expect(first[i * 3 + 1]).toBeLessThanOrEqual(1.2 * 1.05 + 0.45);
    }
    const later = await flakesAt(s, 1.5);
    expect(later).not.toEqual(first);
    const looped = await flakesAt(s, 4.5);
    looped.forEach((v, i) => expect(v).toBeCloseTo(first[i], 4));
  });

  it('holds the flakes still with reduced motion', async () => {
    const s = await stage(<FutureEffect height={1.2} seed={2031} reduced />);
    const first = await flakesAt(s, 1);
    expect(await flakesAt(s, 2.5)).toEqual(first);
  });

  it('lays scanlines over the item, facing the camera', async () => {
    const s = await stage(<FutureEffect height={1.2} seed={2031} reduced={false} />);
    const [scan] = meshesOf(s.state().scene);
    const plane = (scan.geometry as THREE.PlaneGeometry).parameters;
    expect(plane.width).toBeCloseTo(1.1);
    expect(plane.height).toBeCloseTo(1.26);
    expect(scan.parent?.parent?.position.y).toBeCloseTo(0.6);
    const material = scan.material as THREE.MeshBasicMaterial;
    expect(material.opacity).toBeCloseTo(0.3);
    expect(material.map?.repeat.toArray()).toEqual([1, 90]);
    s.state().camera.rotation.set(0, 0.6, 0);
    await s.frame(0.1);
    expect(scan.getWorldQuaternion(new THREE.Quaternion()).angleTo(s.state().camera.quaternion)).toBeCloseTo(0);
  });
});

describe('ItemLabel', () => {
  const label = async (props: { future?: boolean; hovered?: boolean }) => {
    const s = await stage(
      <ItemLabel exhibit={exhibit({ future: props.future ?? false })} position={[0, 3, 0]} hovered={props.hovered} />,
    );
    return s.host.querySelector('.item-label') as HTMLElement;
  };

  it('names the exhibit and its year on a small plaque', async () => {
    const el = await label({});
    expect(el).toHaveTextContent('2012');
    expect(el).toHaveTextContent('CRISPR-Cas9');
    expect(el.className).toBe('item-label');
    expect(el.querySelector('.item-label__hint')).toBeNull();
  });

  it('tags a souvenir from the future', async () => {
    const el = await label({ future: true });
    expect(el).toHaveClass('item-label--future');
    expect(el.querySelector('.item-label__tag')).toHaveTextContent('FUTUR');
  });

  it('grows into the hover hint', async () => {
    const el = await label({ hovered: true });
    expect(el).toHaveClass('item-label--hover');
    expect(el.querySelector('.item-label__hint')).toHaveTextContent('Il tourne sur lui-même / cliquez pour l’attirer');
  });
});
