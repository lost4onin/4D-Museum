import { act, advance, Canvas, createRoot, extend, type Catalogue, type RootState } from '@react-three/fiber';
import type { ReactElement, ReactNode } from 'react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { lightsStore, scrollStore, viewportStore } from '@/ui/stores';
import { CameraRig, camD } from './CameraRig';
import { EntranceMat } from './EntranceMat';
import { Lights } from './Lights';
import { paintLanding } from './paintLanding';
import { QuartzFloor } from './QuartzFloor';
import { itemRefs } from './registry';
import { Road } from './Road';
import Scene from './Scene';
import { Sky, skyUniforms } from './Sky';

// R3F's ES build, as the app bundles it: its CommonJS build would load a second copy of three.js.
vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));
vi.mock('@react-three/drei', async () => ({
  Html: (await import('@react-three/drei/web/Html.js')).Html,
  Billboard: (await import('@react-three/drei/core/Billboard.js')).Billboard,
}));
vi.mock('./paintLanding', () => ({ paintLanding: vi.fn(() => Promise.resolve()) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// As <Canvas> does: every three.js class becomes a JSX element.
extend(THREE as unknown as Catalogue);

type Stage = { state: () => RootState; frame: (t: number) => Promise<void>; unmount: () => Promise<void> };
const stages: Stage[] = [];

type StageOptions = { camera?: THREE.PerspectiveCamera | THREE.OrthographicCamera; width?: number; height?: number };

/** Mounts R3F children on a real scene graph, with a renderer that draws nothing; `frame(t)` runs one frame at t seconds. */
async function stage(node: ReactNode, { camera = new THREE.PerspectiveCamera(), width = 1440, height = 900 }: StageOptions = {}) {
  const canvas = document.body.appendChild(document.createElement('div')).appendChild(document.createElement('canvas'));
  const gl = { domElement: canvas, render: () => {}, setSize: () => {}, setPixelRatio: () => {} } as unknown as THREE.WebGLRenderer;
  const root = createRoot(canvas);
  await root.configure({ gl, camera, frameloop: 'never', dpr: 1, size: { width, height, top: 0, left: 0 } });
  let store!: ReturnType<typeof root.render>;
  await act(async () => {
    store = root.render(node);
  });
  const s: Stage = {
    state: () => store.getState(),
    frame: (t) => act(async () => advance(t, true, store.getState())),
    unmount: () => act(async () => root.unmount()),
  };
  stages.push(s);
  return s;
}

/** Records what each 2D canvas draws as `method fillStyle args`. */
const drawings = new Map<HTMLCanvasElement, string[]>();
function recordingContext(canvas: HTMLCanvasElement) {
  const log: string[] = [];
  drawings.set(canvas, log);
  return new Proxy({} as Record<string, unknown>, {
    get(target, key) {
      const name = String(key);
      if (name in target) return target[name];
      if (name.startsWith('create')) return () => ({ addColorStop: () => {} });
      return (...args: unknown[]) => log.push(`${name} ${String(target.fillStyle)} ${args.join(',')}`);
    },
  });
}

const warn = console.warn;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return recordingContext(this);
  } as never);
  vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('THREE.Clock')) warn(...args);
  });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 });
});

afterEach(async () => {
  for (const s of stages.splice(0)) await s.unmount();
  scrollStore.set({ p: 0 });
  viewportStore.set(viewportScene(1440, 900));
  drawings.clear();
  vi.mocked(paintLanding).mockClear();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

const meshes = (s: Stage) => {
  const found: THREE.Mesh[] = [];
  s.state().scene.traverse((o) => {
    if (o instanceof THREE.Mesh) found.push(o);
  });
  return found;
};

const bounds = (mesh: THREE.Mesh) => {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox as THREE.Box3;
};

const hingeZ = () => viewportStore.get().hinge;

describe('Scene', () => {
  const canvasOf = (children?: ReactNode) => Scene({ children }) as ReactElement<Record<string, unknown> & { children: ReactNode }>;

  it('opens a flat canvas with the eye-level camera of the mockups', () => {
    const el = canvasOf();
    expect(el.type).toBe(Canvas);
    expect(el.props.flat).toBe(true);
    expect(el.props.dpr).toEqual([1, 1.5]);
    expect(el.props.camera).toEqual({ fov: 60, near: 0.1, far: 300, position: [0, 0, 3.12] });
    expect(el.props.gl).toEqual({ antialias: true });
  });

  it('turns on clipping so columns are cut at the floor', () => {
    const gl = { localClippingEnabled: false };
    (canvasOf().props.onCreated as (s: { gl: typeof gl }) => void)({ gl });
    expect(gl.localClippingEnabled).toBe(true);
  });

  it('fills the canvas with the whole museum under the dusk fog', async () => {
    const s = await stage(canvasOf(<mesh name="extra" />).props.children);
    const { scene } = s.state();
    expect(scene.fog).toBeInstanceOf(THREE.Fog);
    const fog = scene.fog as THREE.Fog;
    expect(fog.color.getHexString()).toBe('cfe6ef');
    expect([fog.near, fog.far]).toEqual([15, 42]);
    expect(scene.getObjectByName('extra')).toBeDefined();
    expect(itemRefs.size).toBe(EXHIBITS.length);
    expect(lightsStore.get().hemi).toBeInstanceOf(THREE.HemisphereLight);
    await s.frame(0.5);
    expect(s.state().camera.position.z).toBeCloseTo(hingeZ());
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

  it('widens the lens on a portrait screen', async () => {
    viewportStore.set(viewportScene(390, 844));
    const s = await stage(<CameraRig />);
    expect((s.state().camera as THREE.PerspectiveCamera).fov).toBeCloseTo(109.15, 1);
  });

  it('eases toward the scrolled distance, at most a 0.1 s step per frame', async () => {
    const s = await stage(<CameraRig />);
    const camera = s.state().camera;
    const from = camera.position.z;
    scrollStore.set({ p: 0.52 });
    const target = -(-hingeZ() + 0.5 * (42.5 + hingeZ()));
    await s.frame(5);
    expect(camera.position.z).toBeCloseTo(from + (target - from) * (1 - Math.exp(-SCENE.scroll.dampLambda * 0.1)));
    for (let t = 6; t < 60; t++) await s.frame(t * 0.1 + 5);
    expect(camera.position.z).toBeCloseTo(target, 2);
  });

  it('follows a viewport change on the next frame', async () => {
    const s = await stage(<CameraRig />);
    viewportStore.set(viewportScene(390, 844));
    await s.frame(0.016);
    expect((s.state().camera as THREE.PerspectiveCamera).fov).toBeCloseTo(109.15, 1);
  });

  it('leaves a camera without perspective alone', async () => {
    const camera = new THREE.OrthographicCamera();
    const s = await stage(<CameraRig />, { camera });
    scrollStore.set({ p: 0.5 });
    await s.frame(1);
    expect(camera.position.toArray()).toEqual([0, 0, 0]);
  });
});

describe('Lights', () => {
  it('publishes the dusk lights for the arrival dimming, and withdraws them when unmounted', async () => {
    const s = await stage(<Lights />);
    const { hemi, dir } = lightsStore.get();
    expect(hemi?.color.getHexString()).toBe('ffffff');
    expect(hemi?.groundColor.getHexString()).toBe('dce9ee');
    expect(hemi?.intensity).toBeCloseTo(2.6);
    expect(dir?.position.toArray()).toEqual([4, 10, 12]);
    expect(dir?.intensity).toBeCloseTo(0.9);
    await s.unmount();
    expect(lightsStore.get()).toEqual({ hemi: null, dir: null });
  });
});

describe('QuartzFloor', () => {
  it('lays a 600 m quartz esplanade, one texture repeat every 6 m', async () => {
    const s = await stage(<QuartzFloor />);
    const [floor] = meshes(s);
    const geometry = floor.geometry as THREE.PlaneGeometry;
    expect([geometry.parameters.width, geometry.parameters.height]).toEqual([600, 600]);
    expect(floor.position.toArray()).toEqual([0, SCENE.floorY, -260]);
    expect(floor.rotation.x).toBeCloseTo(-Math.PI / 2);
    const material = floor.material as THREE.MeshStandardMaterial;
    expect(material.roughness).toBeCloseTo(0.45);
    expect(material.map?.repeat.toArray()).toEqual([100, 100]);
    expect(material.map?.wrapS).toBe(THREE.RepeatWrapping);
  });
});

describe('Sky', () => {
  const parts = (s: Stage) => {
    const [sky, haze] = meshes(s);
    return { sky, haze, skyMaterial: sky.material as THREE.ShaderMaterial, hazeMaterial: haze.material as THREE.ShaderMaterial };
  };

  it('draws the dusk sky first, over the whole screen, with stars in its upper 70 %', async () => {
    const { sky, skyMaterial } = parts(await stage(<Sky />));
    expect(sky.frustumCulled).toBe(false);
    expect(sky.renderOrder).toBe(-1000);
    expect(skyMaterial.depthTest).toBe(false);
    const stops = ['c0', 'c1', 'c2', 'c3'].map((k) => (skyMaterial.uniforms[k].value as THREE.Color).getHexString());
    expect(stops).toEqual(SCENE.sky.stops.map(([, c]) => c.slice(1).toLowerCase()));
    expect((skyMaterial.uniforms.uBelow.value as THREE.Color).getHexString()).toBe('cfe6ef');
    expect(skyMaterial.fragmentShader).toContain('t < 0.70');
  });

  it('dims the sky and the haze together', async () => {
    const { skyMaterial, hazeMaterial } = parts(await stage(<Sky />));
    expect(skyMaterial.uniforms.uDim).toBe(skyUniforms.uDim);
    expect(hazeMaterial.uniforms.uDim).toBe(skyUniforms.uDim);
    expect((hazeMaterial.uniforms.uIce.value as THREE.Color).getHexString()).toBe('9ed8ee');
    expect((hazeMaterial.uniforms.uWhite.value as THREE.Color).getHexString()).toBe('eaf4f8');
  });

  it('keeps the haze band 60 m ahead of the camera, 200 px tall and as wide as the screen', async () => {
    const s = await stage(<Sky />, { width: 800, height: 600 });
    s.state().camera.position.z = 10;
    await s.frame(0.016);
    const { haze, skyMaterial } = parts(s);
    const pxToWorld = 60 / 779.4229;
    expect(haze.position.x).toBe(0);
    expect(haze.position.y).toBeCloseTo(10 * pxToWorld, 4);
    expect(haze.position.z).toBeCloseTo(-50);
    expect(haze.scale.x).toBeCloseTo(1440 * pxToWorld * 1.05, 3);
    expect(haze.scale.y).toBeCloseTo(200 * pxToWorld, 3);
    expect((skyMaterial.uniforms.uRes.value as THREE.Vector2).toArray()).toEqual([800, 600]);
  });
});

describe('Road', () => {
  const road = async () => {
    const s = await stage(<Road />);
    const [surface, sheen, lines, bars, dashes, gems] = meshes(s);
    return { s, surface, sheen, lines, bars, dashes, gems };
  };

  it('lays the crimson road between its gold borders, from the end of the mat to 300 m', async () => {
    const { surface, lines } = await road();
    const hw = viewportStore.get().roadHW;
    const box = bounds(surface);
    expect(box.min.x).toBeCloseTo(-hw);
    expect(box.max.x).toBeCloseTo(hw);
    expect(box.max.z).toBeCloseTo(-SCENE.road.start);
    expect(box.min.z).toBeCloseTo(-300);
    expect(box.max.y).toBeCloseTo(SCENE.floorY + 0.004);
    const border = bounds(lines);
    expect(border.min.x).toBeCloseTo(-hw - SCENE.road.outerLine);
    expect(border.max.x).toBeCloseTo(hw + SCENE.road.outerLine);
  });

  it('darkens the crimson toward the horizon', async () => {
    const { surface } = await road();
    const pos = surface.geometry.attributes.position;
    const colors = surface.geometry.attributes.color;
    const colorAt = (z: number) => {
      const i = Array.from({ length: pos.count }, (_, k) => k).find((k) => Math.abs(pos.getZ(k) - z) < 1e-3) ?? -1;
      return new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i)).getHexString();
    };
    expect(colorAt(-SCENE.road.start)).toBe(SCENE.road.near.slice(1).toLowerCase());
    expect(colorAt(-300)).toBe(SCENE.road.far.slice(1).toLowerCase());
  });

  it('inlays crossbars every 3 m and diamonds every 6 m up to 150 m', async () => {
    const { bars, gems, dashes } = await road();
    const hw = viewportStore.get().roadHW;
    expect(bars.geometry.attributes.position.count / 4).toBe(48);
    const barBox = bounds(bars);
    expect([barBox.min.x, barBox.max.x]).toEqual([expect.closeTo(-hw), expect.closeTo(hw)]);
    expect(barBox.max.z).toBeCloseTo(-5.98);
    expect(barBox.min.z).toBeCloseTo(-147.02);
    const gemBox = bounds(gems);
    expect(gemBox.max.z).toBeCloseTo(-5.45);
    expect(gemBox.min.z).toBeCloseTo(-144.55);
    expect(gemBox.max.x).toBeCloseTo(0.38);
    const dashBox = bounds(dashes);
    expect(dashBox.max.x).toBeCloseTo(SCENE.road.guideX + 0.015);
    expect(dashBox.max.z).toBeCloseTo(-SCENE.road.start);
    expect(dashBox.min.z).toBeCloseTo(-150, 0);
  });

  it('lets the faint inlays show the road through without hiding what stands behind', async () => {
    const { surface, sheen, lines, bars, dashes, gems } = await road();
    const mat = (m: THREE.Mesh) => m.material as THREE.MeshStandardMaterial;
    expect(mat(surface).vertexColors).toBe(true);
    expect(mat(sheen).map).toBeInstanceOf(THREE.CanvasTexture);
    expect(mat(sheen).depthWrite).toBe(false);
    expect(mat(lines).transparent).toBe(false);
    expect(mat(lines).depthWrite).toBe(true);
    expect(mat(gems)).toBe(mat(lines));
    expect([mat(bars).opacity, mat(bars).transparent, mat(bars).depthWrite]).toEqual([0.5, true, false]);
    expect(mat(dashes).opacity).toBeCloseTo(0.55);
    expect(mat(lines).polygonOffsetFactor).toBe(-2);
  });

  it('rebuilds the road for a new screen width and frees the old geometry', async () => {
    const { s, surface } = await road();
    const dispose = vi.spyOn(surface.geometry, 'dispose');
    await act(async () => viewportStore.set(viewportScene(390, 844)));
    const [rebuilt] = meshes(s);
    expect(dispose).toHaveBeenCalled();
    expect(bounds(rebuilt).max.x).toBeCloseTo(SCENE.road.hwMin);
  });
});

describe('EntranceMat', () => {
  const mat = (s: Stage) => {
    const [mesh] = meshes(s);
    const material = mesh.material as THREE.MeshBasicMaterial;
    return { mesh, material, map: material.map as THREE.CanvasTexture, canvas: material.map?.image as HTMLCanvasElement };
  };
  const landingPage = () => {
    const page = document.createElement('div');
    page.dataset.landingPage = '';
    return document.body.appendChild(page);
  };

  it('lies flat over the first 3.6 m of the road, as wide as the screen is long', async () => {
    const { mesh, material } = mat(await stage(<EntranceMat />));
    const geometry = mesh.geometry as THREE.PlaneGeometry;
    expect(geometry.parameters.width).toBeCloseTo(1.6 * 3.6);
    expect(geometry.parameters.height).toBeCloseTo(3.6);
    expect(mesh.position.toArray()).toEqual([0, expect.closeTo(SCENE.floorY + 0.003), -1.8]);
    expect(mesh.rotation.x).toBeCloseTo(-Math.PI / 2);
    expect([material.polygonOffset, material.polygonOffsetFactor, material.polygonOffsetUnits]).toEqual([true, -2, -2]);
  });

  it('draws on a canvas twice the page size, filled with quartz until the page is painted', async () => {
    const { map, canvas } = mat(await stage(<EntranceMat />));
    expect([canvas.width, canvas.height]).toEqual([2880, 1800]);
    expect(drawings.get(canvas)).toEqual([`fillRect ${SCENE.floor.color} 0,0,2880,1800`]);
    expect(map.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(map.anisotropy).toBe(8);
  });

  it('paints the landing page into the texture and uploads it', async () => {
    const page = landingPage();
    const { map, canvas } = mat(await stage(<EntranceMat />));
    await vi.waitFor(() => expect(map.version).toBe(2));
    expect(paintLanding).toHaveBeenCalledWith(page, canvas);
  });

  it('paints nothing while there is no landing page', async () => {
    const { map } = mat(await stage(<EntranceMat />));
    await act(async () => {});
    expect(paintLanding).not.toHaveBeenCalled();
    expect(map.version).toBe(1);
  });

  it('waits for the fonts, and gives up if the mat is gone by then', async () => {
    let fontsReady = () => {};
    const ready = new Promise<void>((resolve) => {
      fontsReady = resolve;
    });
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } });
    landingPage();
    const s = await stage(<EntranceMat />);
    expect(paintLanding).not.toHaveBeenCalled();
    await s.unmount();
    await act(async () => fontsReady());
    expect(paintLanding).not.toHaveBeenCalled();
    delete (document as { fonts?: unknown }).fonts;
  });

  it('does not upload a painting that finishes after the mat is gone', async () => {
    let painted = () => {};
    vi.mocked(paintLanding).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          painted = resolve;
        }),
    );
    landingPage();
    const s = await stage(<EntranceMat />);
    const { map } = mat(s);
    await vi.waitFor(() => expect(paintLanding).toHaveBeenCalled());
    await s.unmount();
    await act(async () => painted());
    expect(map.version).toBe(1);
  });

  it('makes a new canvas for a new screen shape and frees the old one', async () => {
    const s = await stage(<EntranceMat />);
    const before = mat(s).map;
    const dispose = vi.spyOn(before, 'dispose');
    await act(async () => viewportStore.set(viewportScene(390, 844)));
    const after = mat(s);
    expect(after.map).not.toBe(before);
    expect(dispose).toHaveBeenCalled();
    expect([after.canvas.width, after.canvas.height]).toEqual([832, 1800]);
    expect((after.mesh.geometry as THREE.PlaneGeometry).parameters.width).toBeCloseTo((390 / 844) * 3.6);
  });

  it('still lays the mat when the browser has no 2D canvas', async () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    const { canvas } = mat(await stage(<EntranceMat />));
    expect(canvas.width).toBe(2880);
    expect(drawings.size).toBe(0);
  });
});
