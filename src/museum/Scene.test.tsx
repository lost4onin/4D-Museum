import { act, Canvas, extend, type Catalogue } from '@react-three/fiber';
import type { ReactElement, ReactNode } from 'react';
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXHIBITS } from '@/content/exhibits';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { lightsStore, scrollStore, viewportStore } from '@/ui/stores';
import { CameraRig, camD } from './CameraRig';
import { EntranceMat } from './EntranceMat';
import { LIGHT_BASE, Lights, lookLights } from './Lights';
import { dimColor } from './look/dim';
import { paintLanding } from './paintLanding';
import { QuartzFloor } from './QuartzFloor';
import { itemRefs } from './registry';
import { Road, ROAD_FAR, ROAD_INLAY, roadMaterial } from './Road';
import { stage, unmountStages, type Stage } from './r3fStage';
import Scene from './Scene';
import { horizonOnScreen, Sky, skyUniforms } from './Sky';

// R3F's ES build, as the app bundles it: its CommonJS build would load a second copy of three.js.
vi.mock('@react-three/fiber', () => import('@react-three/fiber/dist/react-three-fiber.esm.js' as string));
vi.mock('@react-three/drei', async () => ({
  Html: (await import('@react-three/drei/web/Html.js')).Html,
  Billboard: (await import('@react-three/drei/core/Billboard.js')).Billboard,
  PerformanceMonitor: () => null,
}));
vi.mock('./paintLanding', () => ({ paintLanding: vi.fn(() => Promise.resolve()) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// As <Canvas> does: every three.js class becomes a JSX element.
extend(THREE as unknown as Catalogue);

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
  await unmountStages();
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

  it('opens a tone-mapped canvas with the eye-level camera of the mockups, its depth ending inside the fog', () => {
    const el = canvasOf();
    expect(el.type).toBe(Canvas);
    expect(el.props.flat).toBeUndefined();
    expect(el.props.dpr).toEqual([1, 2]);
    expect(el.props.camera).toEqual({ fov: 60, near: 0.3, far: 120, position: [0, 0, 3.12] });
    expect(el.props.gl).toMatchObject({
      antialias: true,
      toneMapping: THREE.NeutralToneMapping,
      outputColorSpace: THREE.SRGBColorSpace,
    });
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
    expect(fog.color.getHexString()).toBe(SCENE.fog.color.slice(1).toLowerCase());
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
    expect(hemi?.intensity).toBeCloseTo(LIGHT_BASE.hemi);
    expect(dir?.intensity).toBeCloseTo(LIGHT_BASE.dir);
    expect(dir?.position.z).toBeLessThan(0);
    expect(dir?.color.getHexString()).toBe('ffe6c4');
    expect(lookLights.fill?.intensity).toBeCloseTo(LIGHT_BASE.fill);
    await s.unmount();
    expect(lightsStore.get()).toEqual({ hemi: null, dir: null });
    expect(lookLights.fill).toBeNull();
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
    expect(material.roughness).toBeCloseTo(0.42);
    expect(material.dithering).toBe(true);
    expect(material.map?.repeat.toArray()).toEqual([100, 100]);
    expect(material.map?.wrapS).toBe(THREE.RepeatWrapping);
  });
});

describe('Sky', () => {
  const skyOf = (s: Stage) => {
    const [sky] = meshes(s);
    return { sky, material: sky.material as THREE.ShaderMaterial };
  };

  it('draws the dusk sky, the haze and the sun glow first, in one full-screen pass', async () => {
    const s = await stage(<Sky />);
    const { sky, material } = skyOf(s);
    expect(meshes(s)).toHaveLength(1);
    expect(sky.frustumCulled).toBe(false);
    expect(sky.renderOrder).toBe(-1000);
    expect(material.depthTest).toBe(false);
    const stops = ['c0', 'c1', 'c2', 'c3'].map((k) => (material.uniforms[k].value as THREE.Color).getHexString());
    expect(stops).toEqual(SCENE.sky.stops.map(([, c]) => c.slice(1).toLowerCase()));
    expect(material.fragmentShader).toContain('t < 0.70');
  });

  it('meets the fog at the horizon: below it, and at the foot of the haze, the sky is the fog colour', async () => {
    const s = await stage(<Sky />, { width: 800, height: 600 });
    await s.frame(0.016);
    const { material } = skyOf(s);
    expect((material.uniforms.uBelow.value as THREE.Color).getHexString()).toBe(SCENE.fog.color.slice(1).toLowerCase());
    expect(material.fragmentShader).toContain('mix(uBelow, uWhite');
    expect(material.uniforms.uHorizon.value).toBeCloseTo(0.5);
    expect((material.uniforms.uRes.value as THREE.Vector2).toArray()).toEqual([800, 600]);
  });

  it('dims every colour of the sky through the shared darkening rule', async () => {
    const s = await stage(<Sky />);
    skyUniforms.uDim.value = 0.86;
    await s.frame(0.016);
    const { material } = skyOf(s);
    const below = material.uniforms.uBelow.value as THREE.Color;
    expect(below.getHex()).toBe(dimColor(new THREE.Color(), new THREE.Color(SCENE.fog.color), 0.86).getHex());
    skyUniforms.uDim.value = 0;
  });

  it('finds the horizon on screen for a camera looking down the road', () => {
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.3, 120);
    expect(horizonOnScreen(camera)).toBeCloseTo(0.5);
    camera.setViewOffset(1000, 1000, 0, 100, 1000, 1000);
    expect(horizonOnScreen(camera)).toBeGreaterThan(0.5);
  });
});

describe('Road', () => {
  it('lays one crimson strip from the end of the mat to the far plane, a little wider than the borders', async () => {
    const s = await stage(<Road />);
    expect(meshes(s)).toHaveLength(1);
    const [road] = meshes(s);
    const hw = viewportStore.get().roadHW;
    const box = bounds(road);
    expect(box.max.x).toBeGreaterThan(hw + SCENE.road.outerLine);
    expect(box.max.x).toBeLessThan(hw + 0.2);
    expect(box.max.z).toBeCloseTo(-SCENE.road.start);
    expect(box.min.z).toBeCloseTo(-ROAD_FAR);
    expect(box.max.y).toBeCloseTo(SCENE.floorY + 0.004);
  });

  it('inlays its gold in the shader, antialiased, as metal', () => {
    const m = roadMaterial(2.6);
    expect(m.userData.uniforms.uHW.value).toBe(2.6);
    const shader = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    m.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms.uGold).toBeDefined();
    expect(shader.vertexShader).toContain('vRoad = vec2(position.x, -position.z)');
    expect(shader.fragmentShader).toContain('fwidth');
    expect(shader.fragmentShader).toContain('metalnessFactor = mix(metalnessFactor, 1.0, roadGold)');
    expect(shader.fragmentShader).toContain('roadGoldMask(vRoad.x, vRoad.y)');
    expect(ROAD_INLAY).toContain(`mod(d + ${(SCENE.road.diamondEvery / 2).toFixed(4)}`);
  });

  it('rebuilds the road for a new screen width and frees the old one', async () => {
    const s = await stage(<Road />);
    const [road] = meshes(s);
    const dispose = vi.spyOn(road.geometry, 'dispose');
    await act(async () => viewportStore.set(viewportScene(390, 844)));
    const [rebuilt] = meshes(s);
    expect(dispose).toHaveBeenCalled();
    expect((rebuilt.material as THREE.MeshStandardMaterial).userData.uniforms.uHW.value).toBeCloseTo(SCENE.road.hwMin);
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
