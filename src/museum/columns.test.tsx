import { act, extend, type Catalogue } from '@react-three/fiber';
import { createRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { museumEvents, type MuseumEvent } from '@/lib/events';
import { layoutExhibits, type PlacedExhibit } from '@/lib/layout/exhibits';
import { SCENE } from '@/lib/scene/config';
import { IONIC } from '@/lib/scene/ionic';
import { flightStore, hoverStore, scrollStore } from '@/ui/stores';
import { Colonnade, Column, columnMaterials, slotHidden } from './Column';
import { columnGeometry, fluteShaft, goldGeometry, marbleGeometry } from './column/geometry';
import { marbleMaterial } from './column/marble';
import { contactShadowTexture } from './column/shadowTexture';
import { columnSlots, labelAnchors } from './column/slots';
import { distanceScale, ExhibitStand, hoverExhibit, openExhibit } from './ExhibitStand';
import { Exhibits } from './Exhibits';
import { driveRing, GroundRing, RING_R } from './GroundRing';
import { HoverOrbit } from './HoverOrbit';
import { ItemLabel } from './ItemLabel';
import { LabelLayer, labelSetStore } from './labels/LabelLayer';
import { stage as mount, unmountStages, type Stage } from './r3fStage';
import { itemRefs } from './registry';

vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));
vi.mock('@react-three/drei', async () => ({
  Html: (await import('@react-three/drei/web/Html.js')).Html,
  Billboard: (await import('@react-three/drei/core/Billboard.js')).Billboard,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
extend(THREE as unknown as Catalogue);

const stage = (node: ReactNode) => mount(node, { camera: new THREE.PerspectiveCamera(60, 1.6, 0.1, 300) });
const warn = console.warn;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() =>
    new Proxy({} as Record<string, unknown>, {
      get: (target, key) => {
        if (String(key) in target) return target[String(key)];
        if (String(key) === 'createImageData') return (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) });
        return () => ({ addColorStop: () => {} });
      },
    })) as never);
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('THREE.Clock')) warn(...args);
  });
  hoverStore.set(null);
  flightStore.set({ status: 'idle' });
  scrollStore.set({ p: 0.3 });
  document.body.style.cursor = '';
});

afterEach(async () => {
  await unmountStages();
  vi.restoreAllMocks();
  delete (window as { matchMedia?: unknown }).matchMedia;
  document.body.innerHTML = '';
  columnSlots.clear();
  labelAnchors.clear();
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
const reduceMotion = () => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches: true }) });
};

function parts(id = 'crispr-cas9') {
  const item = itemRefs.get(id) as THREE.Group;
  const stand = item.parent as THREE.Group;
  const outer = stand.parent as THREE.Group;
  return {
    item,
    stand,
    outer,
    ring: outer.children[0] as THREE.Group,
    columnHit: stand.getObjectByName('column-hit') as THREE.Mesh,
    itemHit: item.getObjectByName('item-hit') as THREE.Mesh,
  };
}

type Handlers = Record<string, (e: unknown) => void>;
const handlers = (o: THREE.Object3D) => (o as unknown as { __r3f: { handlers: Handlers } }).__r3f.handlers;
const event = { stopPropagation: () => {} };

async function frames(s: Stage, from: number, to: number, step = 0.05) {
  for (let t = from; t <= to + 1e-9; t += step) await s.frame(t);
}

describe('column geometry', () => {
  it('stands 2.2 m tall on its plinth, no wider than the plinth', () => {
    const g = marbleGeometry();
    const box = g.boundingBox as THREE.Box3;
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(SCENE.column.height, 3);
    expect(box.max.x).toBeLessThanOrEqual(0.46);
    expect(box.max.z).toBeLessThanOrEqual(SCENE.column.plinth / 2 + 1e-6);
  });

  it('carries baked AO as vertex colours, darker at the foot', () => {
    const g = marbleGeometry();
    const color = g.attributes.color;
    const pos = g.attributes.position;
    let foot = 1;
    let top = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < 0.01) foot = Math.min(foot, color.getX(i));
      if (pos.getY(i) > 1.2 && pos.getY(i) < 1.7) top = Math.max(top, color.getX(i));
    }
    expect(foot).toBeLessThan(0.8);
    expect(top).toBeGreaterThan(0.9);
    expect(g.attributes.ao).toBeUndefined();
  });

  it('cuts 24 flutes with fillets into the shaft', () => {
    const g = fluteShaft();
    const pos = g.attributes.position;
    const y = 1.0;
    const radii: number[] = [];
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getY(i) - y) < 0.07) radii.push(Math.hypot(pos.getX(i), pos.getZ(i)));
    const max = Math.max(...radii);
    const min = Math.min(...radii);
    expect(max - min).toBeGreaterThan(0.015);
    // 24 periods of 12 vertices per ring, fillet edges doubled for crisp edges.
    expect(pos.count % (SCENE.column.flutes * 12)).toBe(0);
  });

  it('puts gold on the astragal, the volute eyes and the bolster bands', () => {
    const g = goldGeometry();
    const box = g.boundingBox as THREE.Box3;
    expect(box.min.y).toBeLessThan(IONIC.astragal.y);
    expect(box.max.z).toBeGreaterThan(IONIC.pulvinus.halfZ);
  });

  it('is built once and shared', () => {
    expect(columnGeometry()).toBe(columnGeometry());
    expect(columnMaterials()).toBe(columnMaterials());
  });
});

describe('marble', () => {
  it('veins the marble in the shader, keyed so every column shares one program', () => {
    const m = marbleMaterial();
    expect(m.vertexColors).toBe(true);
    const shader = {
      vertexShader: '#include <common>\n#include <begin_vertex>',
      fragmentShader: '#include <common>\n#include <color_fragment>',
      uniforms: {},
    };
    m.onBeforeCompile(shader as never, {} as never);
    expect(shader.vertexShader).toContain('vMarble = position');
    expect(shader.fragmentShader).toContain('mFbm');
    expect(m.customProgramCacheKey()).toBe('musee-marble-v1');
  });

  it('draws one soft contact shadow texture', () => {
    expect(contactShadowTexture()).toBe(contactShadowTexture());
  });
});

describe('Column and Colonnade', () => {
  it('draws a single column with the shared parts', async () => {
    const s = await stage(<Column />);
    const meshes: THREE.Mesh[] = [];
    s.state().scene.traverse((o) => o instanceof THREE.Mesh && meshes.push(o));
    expect(meshes.map((m) => m.geometry)).toEqual([columnGeometry().marble, columnGeometry().gold]);
  });

  it('draws every column in three instanced meshes (near, gold, far), from the slots', async () => {
    columnSlots.set('a', { x: 4.6, y: -1.8, z: -10 });
    columnSlots.set('b', { x: -4.6, y: -2.5, z: -12 });
    const s = await stage(<Colonnade />);
    await s.frame(0.1);
    const instanced: THREE.InstancedMesh[] = [];
    s.state().scene.traverse((o) => o instanceof THREE.InstancedMesh && instanced.push(o));
    expect(instanced).toHaveLength(3);
    expect(instanced[0].count).toBe(2);
    const m = new THREE.Matrix4();
    instanced[1].getMatrixAt(1, m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    expect(at.x).toBeCloseTo(-4.6);
    expect(at.y).toBeCloseTo(-2.5);
    expect(at.z).toBeCloseTo(-12);
  });

  it('skips parked, behind-the-camera and sunk columns, and gives distant ones the cheap marble', async () => {
    columnSlots.set('near', { x: 4.6, y: -1.8, z: -10 });
    columnSlots.set('far', { x: -4.6, y: -1.8, z: -30 });
    columnSlots.set('parked', { x: 4.6, y: -1000, z: -12 });
    columnSlots.set('sunk', { x: 4.6, y: -4.1, z: -14 });
    columnSlots.set('behind', { x: 4.6, y: -1.8, z: 12 });
    const s = await stage(<Colonnade />);
    await s.frame(0.1);
    const instanced: THREE.InstancedMesh[] = [];
    s.state().scene.traverse((o) => o instanceof THREE.InstancedMesh && instanced.push(o));
    const [near, gold, far] = instanced;
    expect([near.count, far.count, gold.count]).toEqual([1, 1, 2]);
    expect(far.geometry).toBe(columnGeometry().marbleFar);
  });

  it('knows which slots are hidden', () => {
    expect(slotHidden(-1000)).toBe(true);
    expect(slotHidden(SCENE.floorY - SCENE.column.height)).toBe(true);
    expect(slotHidden(SCENE.floorY)).toBe(false);
  });
});

describe('Exhibits', () => {
  it('stands every exhibit at its place, then the colonnade and the labels', async () => {
    const s = await stage(<Exhibits />);
    await s.frame(0.1);
    for (const p of layoutExhibits(EXHIBITS)) {
      expect(itemRefs.get(p.exhibit.id)?.parent?.parent?.position.toArray()).toEqual([p.x, 0, -p.d]);
    }
    expect(columnSlots.size).toBe(EXHIBITS.length);
    expect(s.state().scene.getObjectByName('colonnade')).toBeDefined();
  });
});

describe('ExhibitStand', () => {
  it('stands a near column up, its item floating, from the first frame', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { stand, item } = parts();
    expect(stand.position.y).toBeCloseTo(SCENE.floorY);
    expect(item.position.y).toBeCloseTo(SCENE.column.height + SCENE.float.height, 1);
    expect(columnSlots.get('crispr-cas9')).toEqual({ x: -4.6, y: SCENE.floorY, z: -10 });
  });

  it('keeps a far column under the quartz, the opening showing', async () => {
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(0);
    const { stand, ring } = parts();
    expect(stand.visible).toBe(false);
    expect(columnSlots.get('crispr-cas9')?.y).toBe(-1000);
    expect(ring.visible).toBe(true);
  });

  it('rises on a spring when the camera comes closer, never past the top', async () => {
    const s = await stage(<ExhibitStand placed={placed(25)} />);
    await s.frame(0);
    const { stand } = parts();
    const low = stand.position.y;
    s.state().camera.position.z = -15;
    await s.frame(0.05);
    const mid = stand.position.y;
    expect(mid).toBeGreaterThan(low);
    expect(mid).toBeLessThan(SCENE.floorY);
    await frames(s, 0.1, 3);
    expect(stand.position.y).toBeCloseTo(SCENE.floorY, 4);
  });

  it('lifts the item only once the column is nearly up', async () => {
    const s = await stage(<ExhibitStand placed={placed(22)} />);
    await s.frame(0);
    const { item } = parts();
    expect(item.position.y).toBeCloseTo(SCENE.column.height, 3);
  });

  it('stands every column with reduced motion, without bob', async () => {
    reduceMotion();
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(0);
    const { stand, item } = parts();
    expect(stand.position.y).toBeCloseTo(SCENE.floorY);
    await s.frame(0.8);
    expect(item.position.y).toBeCloseTo(SCENE.column.height + SCENE.float.height);
  });

  it('publishes its label anchor, shown only near and ahead', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    expect(labelAnchors.get('crispr-cas9')).toMatchObject({ show: true, side: -1, r: 10 });
    s.state().camera.position.z = -11;
    await s.frame(0.1);
    expect(labelAnchors.get('crispr-cas9')?.show).toBe(false);
  });

  it('reports walking past an exhibit', async () => {
    const seen: MuseumEvent[] = [];
    const off = museumEvents.onAny((e) => seen.push(e));
    const s = await stage(<ExhibitStand placed={placed(5)} />);
    await s.frame(0);
    s.state().camera.position.z = -6;
    await s.frame(0.1);
    off();
    expect(seen).toContainEqual({ type: 'museum.walked', year: 2012 });
  });

  it('forgets its slots when removed', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    await s.unmount();
    expect(columnSlots.has('crispr-cas9')).toBe(false);
    expect(labelAnchors.has('crispr-cas9')).toBe(false);
    expect(itemRefs.has('crispr-cas9')).toBe(false);
  });
});

describe('ExhibitStand interaction', () => {
  it('hovers from the item or its column, easing the spin in, with a gold orbit', async () => {
    const seen: MuseumEvent[] = [];
    const off = museumEvents.onAny((e) => seen.push(e));
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item, columnHit, itemHit } = parts();
    expect((itemHit.material as THREE.Material).visible).toBe(false);
    await act(async () => handlers(columnHit).onPointerOver(event));
    off();
    expect(hoverStore.get()).toBe('crispr-cas9');
    expect(document.body.style.cursor).toBe('pointer');
    expect(seen).toContainEqual({ type: 'exhibit.hovered', id: 'crispr-cas9' });
    await s.frame(0.05);
    const early = item.rotation.y;
    await frames(s, 0.1, 2);
    expect(early).toBeLessThan(0.02);
    expect(item.rotation.y).toBeGreaterThan(1);
    expect(s.state().scene.getObjectByName('hover-orbit')).toBeDefined();
  });

  it('turns back to face the visitor once the pointer leaves', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item } = parts();
    await act(async () => handlers(item).onPointerOver(event));
    await frames(s, 0.1, 1);
    await act(async () => handlers(item).onPointerOut(event));
    expect(hoverStore.get()).toBeNull();
    await frames(s, 1.1, 4, 0.1);
    expect(item.rotation.y).toBe(0);
  });

  it('ignores a column still under the quartz', async () => {
    const s = await stage(<ExhibitStand placed={placed(40)} />);
    await s.frame(0);
    const { item } = parts();
    await act(async () => handlers(item).onPointerOver(event));
    await act(async () => handlers(item).onClick(event));
    expect(hoverStore.get()).toBeNull();
    expect(flightStore.get()).toEqual({ status: 'idle' });
  });

  it('keeps a hovered item still with reduced motion', async () => {
    reduceMotion();
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item } = parts();
    await act(async () => handlers(item).onPointerOver(event));
    await frames(s, 0.1, 1, 0.1);
    expect(item.rotation.y).toBe(0);
  });

  it('sends the item off on a click of its column, leaving an ice glow', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    const { item, columnHit } = parts();
    await act(async () => handlers(columnHit).onClick(event));
    expect(flightStore.get()).toMatchObject({ status: 'flyingIn', id: 'crispr-cas9' });
    expect(item.visible).toBe(false);
    await s.frame(0.1);
    expect(labelAnchors.get('crispr-cas9')?.show).toBe(false);
    hoverExhibit('crispr-cas9');
    expect(hoverStore.get()).toBeNull();
  });

  it('drops the hover when another exhibit is open', async () => {
    const s = await stage(<ExhibitStand placed={placed(10)} />);
    await s.frame(0);
    await act(async () => handlers(parts().item).onPointerOver(event));
    await act(async () => flightStore.set({ status: 'open', id: 'autre', startedAt: 0 }));
    await s.frame(0.1);
    expect(hoverStore.get()).toBeNull();
    openExhibit('crispr-cas9');
    expect(flightStore.get()).toMatchObject({ id: 'autre' });
  });
});

describe('GroundRing', () => {
  it('opens a gold-rimmed hole wide enough for the plinth', async () => {
    const ref = createRef<THREE.Group>();
    await stage(<GroundRing ref={ref} />);
    const group = ref.current as THREE.Group;
    expect(group.position.y).toBeCloseTo(SCENE.floorY + 0.012);
    expect(RING_R).toBeGreaterThan((SCENE.column.plinth / 2) * Math.SQRT2);
    expect(group.children.map((c) => c.name)).toEqual(['hole', 'rim', 'glow']);
  });

  it('pulses the rim as the column passes and closes once it stands', async () => {
    const ref = createRef<THREE.Group>();
    await stage(<GroundRing ref={ref} />);
    const group = ref.current as THREE.Group;
    const rim = group.getObjectByName('rim') as THREE.Mesh;
    driveRing(group, 0.3, 0.25, false);
    expect((rim.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeCloseTo(1.4);
    driveRing(group, 0.3, 0.25, true);
    expect((rim.material as THREE.MeshStandardMaterial).emissiveIntensity).toBeCloseTo(0.5);
    driveRing(group, 1, 1, false);
    expect(group.visible).toBe(false);
  });
});

describe('HoverOrbit', () => {
  it('fades and grows in over a quarter second', async () => {
    const s = await stage(<HoverOrbit y={3} />);
    const orbit = s.state().scene.getObjectByName('hover-orbit') as THREE.Mesh;
    await s.frame(0);
    await s.frame(0.1);
    const mid = (orbit.material as THREE.MeshBasicMaterial).opacity;
    await frames(s, 0.15, 0.6);
    expect(mid).toBeLessThan(0.9);
    expect((orbit.material as THREE.MeshBasicMaterial).opacity).toBeCloseTo(0.9);
    expect(orbit.scale.x).toBeCloseTo(1);
  });
});

describe('ItemLabel', () => {
  async function render(props: Partial<Parameters<typeof ItemLabel>[0]> = {}) {
    const { createRoot } = await import('react-dom/client');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    await act(async () => root.render(<ItemLabel exhibit={exhibit()} {...props} />));
    return host.querySelector('button') as HTMLButtonElement;
  }

  it('is a real button naming the work and its year', async () => {
    const el = await render();
    expect(el.type).toBe('button');
    expect(el).toHaveAccessibleName('2012 CRISPR-Cas9 : examiner l’œuvre');
    expect(el.querySelector('.item-label__hint')).toBeNull();
  });

  it('tags a souvenir from the future', async () => {
    const el = await render({ exhibit: exhibit({ future: true }) });
    expect(el).toHaveClass('item-label--future');
    expect(el.querySelector('.item-label__tag')).toHaveTextContent('Futur');
  });

  it('shows the hint, pointer-aware', async () => {
    expect((await render({ hovered: true })).querySelector('.item-label__hint')).toHaveTextContent('Cliquez pour l’examiner');
    expect((await render({ hovered: true, coarse: true })).querySelector('.item-label__hint')).toHaveTextContent(
      'Touchez pour l’examiner',
    );
  });

  it('opens the work and hovers it from the mouse or the keyboard', async () => {
    const onActivate = vi.fn();
    const onHover = vi.fn();
    const el = await render({ onActivate, onHover });
    await act(async () => el.click());
    expect(onActivate).toHaveBeenCalledWith('crispr-cas9');
    await act(async () => el.focus());
    expect(onHover).toHaveBeenCalledWith('crispr-cas9', true);
    await act(async () => el.blur());
    expect(onHover).toHaveBeenCalledWith('crispr-cas9', false);
  });
});

describe('LabelLayer', () => {
  it('renders the near labels as buttons in the page and places them in the safe area', async () => {
    document.body.appendChild(document.createElement('main'));
    const s = await stage(
      <>
        <ExhibitStand placed={placed(8)} />
        <LabelLayer />
      </>,
    );
    await s.frame(0);
    await s.frame(0.05);
    await act(async () => {});
    await s.frame(0.1);
    const button = document.querySelector('main .label-layer button.item-label') as HTMLButtonElement;
    expect(button).not.toBeNull();
    expect(labelSetStore.get()).toEqual(['crispr-cas9']);
    expect(button.dataset.shown).toBe('1');
    expect(button.style.transform).toMatch(/translate3d/);
    await act(async () => button.click());
    expect(flightStore.get()).toMatchObject({ status: 'flyingIn', id: 'crispr-cas9' });
  });

  it('shows no label before the drop has ended', async () => {
    scrollStore.set({ p: 0.05 });
    const s = await stage(
      <>
        <ExhibitStand placed={placed(8)} />
        <LabelLayer />
      </>,
    );
    await s.frame(0);
    await s.frame(0.05);
    expect(labelSetStore.get()).toEqual([]);
  });
});

describe('distanceScale', () => {
  it('is 1 up close, grows smoothly to 1.25 at 30 m and stays there', () => {
    expect(distanceScale(-5)).toBe(1);
    expect(distanceScale(8)).toBe(1);
    expect(distanceScale(19)).toBeCloseTo(1.125);
    expect(distanceScale(30)).toBeCloseTo(1.25);
    expect(distanceScale(60)).toBeCloseTo(1.25);
  });
});
