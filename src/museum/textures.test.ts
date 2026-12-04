import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { glowTexture, paintingTexture, QUARTZ_REPEAT_M, quartzTexture, scanlineTexture, sheenTexture } from './textures';

type Gradient = { kind: 'linear' | 'radial'; args: number[]; stops: [number, string][] };
type Sketch = { calls: string[]; gradients: Gradient[] };

/** A 2D context that writes down what is drawn: `name fillStyle|strokeStyle args`. */
function recordingContext(sketch: Sketch) {
  const state: Record<string, unknown> = {};
  const gradient = (kind: Gradient['kind']) => (...args: number[]) => {
    const g: Gradient = { kind, args, stops: [] };
    sketch.gradients.push(g);
    return { addColorStop: (offset: number, color: string) => g.stops.push([offset, color]) };
  };
  const methods: Record<string, unknown> = {
    createLinearGradient: gradient('linear'),
    createRadialGradient: gradient('radial'),
  };
  return new Proxy(state, {
    get(target, key) {
      const name = String(key);
      if (name in methods) return methods[name];
      if (name in target) return target[name];
      return (...args: unknown[]) => {
        sketch.calls.push(`${name} ${String(target.fillStyle)}|${String(target.strokeStyle)} ${args.join(',')}`);
      };
    },
  });
}

let sketches: Sketch[] = [];

beforeEach(() => {
  sketches = [];
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => {
    const sketch: Sketch = { calls: [], gradients: [] };
    sketches.push(sketch);
    return recordingContext(sketch);
  }) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const canvasOf = (tex: THREE.CanvasTexture) => tex.image as HTMLCanvasElement;
const callsNamed = (sketch: Sketch, name: string) => sketch.calls.filter((c) => c.startsWith(`${name} `));

describe('quartzTexture', () => {
  it('lays 4 × 4 bevelled quartz blocks on a 1024 px repeating sRGB canvas', () => {
    const tex = quartzTexture();
    expect(canvasOf(tex).width).toBe(1024);
    expect(canvasOf(tex).height).toBe(1024);
    expect(tex.wrapS).toBe(THREE.RepeatWrapping);
    expect(tex.wrapT).toBe(THREE.RepeatWrapping);
    expect(tex.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(tex.anisotropy).toBe(8);

    const fills = callsNamed(sketches[0], 'fillRect');
    expect(fills[0]).toBe('fillRect #E9E7E2|undefined 0,0,1024,1024');
    const faces = fills.filter((c) => c.startsWith('fillRect #FBFAF7'));
    expect(faces).toHaveLength(16);
    expect(faces[0]).toMatch(/^fillRect #FBFAF7\|.* 17\.92,17\.92,220\.16,220\.16$/);
  });

  it('draws the navy seams between blocks at 9 % opacity', () => {
    quartzTexture();
    const seams = callsNamed(sketches[0], 'stroke').filter((c) => c.includes('|rgba(11,20,51,.09)'));
    expect(seams).toHaveLength(5);
    expect(callsNamed(sketches[0], 'moveTo')).toContain('moveTo #FBFAF7|rgba(11,20,51,.09) 768,0');
  });

  it('veins the same blocks on every visit', () => {
    quartzTexture();
    quartzTexture();
    const veins = (sketch: Sketch) => callsNamed(sketch, 'quadraticCurveTo');
    expect(veins(sketches[0]).length).toBeGreaterThan(0);
    expect(veins(sketches[0]).length).toBeLessThan(16);
    expect(veins(sketches[1])).toEqual(veins(sketches[0]));
  });

  it('covers 6 m of floor per repeat', () => {
    expect(QUARTZ_REPEAT_M).toBe(6);
  });

  it('fails loudly when the browser has no 2D canvas', () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    expect(() => quartzTexture()).toThrow('2D canvas unavailable');
  });
});

describe('sheenTexture', () => {
  it('fades a 10 % white sheen in from both edges of the road', () => {
    const tex = sheenTexture();
    expect([canvasOf(tex).width, canvasOf(tex).height]).toEqual([64, 1]);
    expect(tex.wrapS).toBe(THREE.ClampToEdgeWrapping);
    expect(sketches[0].gradients).toEqual([
      {
        kind: 'linear',
        args: [0, 0, 64, 0],
        stops: [
          [0, 'rgba(255,255,255,0)'],
          [0.5, 'rgba(255,255,255,.10)'],
          [1, 'rgba(255,255,255,0)'],
        ],
      },
    ]);
    expect(callsNamed(sketches[0], 'fillRect')).toHaveLength(1);
  });
});

describe('paintingTexture', () => {
  it.each([
    ['A', [0, 0, 256, 180], '#0B1433', '#FFA51F'],
    ['B', [0, 180, 256, 0], '#1D3570', '#FFFFFF'],
    ['C', [0, 0, 0, 180], '#070D26', '#9ED8EE'],
  ] as const)('paints canvas %s along its own gradient', (variant, direction, first, last) => {
    const tex = paintingTexture(variant);
    expect([canvasOf(tex).width, canvasOf(tex).height]).toEqual([256, 180]);
    const [gradient] = sketches[0].gradients;
    expect(gradient.args).toEqual(direction);
    expect(gradient.stops[0]).toEqual([0, first]);
    expect(gradient.stops.at(-1)).toEqual([1, last]);
    expect(callsNamed(sketches[0], 'fillRect')).toHaveLength(1);
  });
});

describe('glowTexture', () => {
  it('fades a white core out to transparent ice', () => {
    const tex = glowTexture();
    expect([canvasOf(tex).width, canvasOf(tex).height]).toEqual([128, 128]);
    const [gradient] = sketches[0].gradients;
    expect(gradient.kind).toBe('radial');
    expect(gradient.args).toEqual([64, 64, 0, 64, 64, 64]);
    expect(gradient.stops.map(([offset]) => offset)).toEqual([0, 0.4, 1]);
    expect(gradient.stops[2][1]).toBe('rgba(158,216,238,0)');
  });
});

describe('scanlineTexture', () => {
  it('repeats a sharp 2 px white line every 8 px', () => {
    const tex = scanlineTexture();
    expect([canvasOf(tex).width, canvasOf(tex).height]).toEqual([4, 8]);
    expect(callsNamed(sketches[0], 'fillRect')).toEqual(['fillRect rgba(255,255,255,.55)|undefined 0,0,4,2']);
    expect(tex.wrapT).toBe(THREE.RepeatWrapping);
    expect(tex.magFilter).toBe(THREE.NearestFilter);
  });
});
