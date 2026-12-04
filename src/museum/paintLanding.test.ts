import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paintLanding } from './paintLanding';

type Box = [left: number, top: number, width: number, height: number];

const SHADOWS = [
  'rgb(255, 165, 31) 0px 0px 0px 3px inset',
  'rgba(11, 20, 51, 0.55) 0px 0px 0px 4px inset',
  'rgba(3, 6, 20, 0.35) 5px 5px 0px 0px',
  'rgba(3, 6, 20, 0.5) 0px 8px 24px 0px',
].join(', ');

const PAGE = `
<div id="tilt" style="transform: rotateX(54deg)">
  <div id="page" style="background-color: rgb(244, 242, 238)">
    <div id="frame" style="border: 2px dashed rgb(255, 165, 31); border-top-left-radius: 12px"></div>
    <div id="qr" style="border: 1px solid rgb(11, 20, 51)"></div>
    <button id="enter" style="background-color: rgb(255, 165, 31); border-top-left-radius: 8px; box-shadow: ${SHADOWS};
      font: normal 600 16px Inter; color: rgb(11, 20, 51); letter-spacing: 1px">Entrer</button>
    <p id="story" style="font: italic 400 17px Inter, sans-serif; color: rgb(11, 20, 51); opacity: 0.5">Nous revenons <span id="year">de 2046</span><span>fantôme</span></p>
    <svg id="icon" style="fill: rgb(255, 165, 31)"><path style="stroke: rgb(11, 20, 51); stroke-width: 2px" d="M0 0h4"></path></svg>
    <img id="logo" src="logo.png" alt=""><img id="broken" src="broken.png" alt=""><img id="loading" src="slow.png" alt="">
    <div id="hidden" style="display: none; background-color: rgb(0, 0, 0)">caché</div>
  </div>
</div>`;

const LAYOUT: Record<string, Box> = {
  page: [100, 50, 1440, 900],
  frame: [124, 74, 1392, 852],
  qr: [1300, 800, 100, 100],
  enter: [600, 500, 240, 60],
  story: [400, 400, 640, 30],
  year: [540, 400, 70, 30],
  icon: [1200, 100, 24, 24],
  logo: [150, 70, 80, 40],
  broken: [250, 70, 80, 40],
  loading: [350, 70, 80, 40],
  hidden: [0, 0, 100, 100],
};

const rects = new Map<Element, Box>();

const domRect = ([left, top, width, height]: Box) =>
  ({ left, top, width, height, x: left, y: top, right: left + width, bottom: top + height }) as DOMRect;

/** Each word is laid out 10 px per character from its element's left edge; elements without a box hide their words. */
function fakeRange() {
  let node: Node | null = null;
  let start = 0;
  let end = 0;
  return {
    setStart: (n: Node, offset: number) => {
      node = n;
      start = offset;
    },
    setEnd: (_n: Node, offset: number) => {
      end = offset;
    },
    getBoundingClientRect: () => {
      const box = node?.parentElement ? rects.get(node.parentElement) : undefined;
      if (!box) return domRect([0, 0, 0, 0]);
      return domRect([box[0] + start * 10, box[1], (end - start) * 10, 20]);
    },
  } as unknown as Range;
}

/** A 2D context that logs each paint with the state it was painted in. */
function recordingContext() {
  const log: string[] = [];
  const images: HTMLImageElement[] = [];
  let path: number[] = [];
  let dash: number[] = [];
  const g = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    letterSpacing: '',
    textBaseline: '',
    setTransform: (...m: number[]) => log.push(`transform ${m.join(',')}`),
    beginPath: () => {
      path = [];
    },
    roundRect: (...r: number[]) => {
      path = r;
    },
    setLineDash: (segments: number[]) => {
      dash = segments;
    },
    fill: () => log.push(`fill ${g.fillStyle} [${path.join(',')}] α${g.globalAlpha}`),
    stroke: () => log.push(`stroke ${g.strokeStyle} w${g.lineWidth} dash[${dash.join(',')}] [${path.join(',')}] α${g.globalAlpha}`),
    measureText: () => ({ width: 0, fontBoundingBoxAscent: 14 }),
    fillText: (text: string, x: number, y: number) =>
      log.push(`text ${text} ${x},${y} ${g.font} ${g.fillStyle} ls${g.letterSpacing} ${g.textBaseline} α${g.globalAlpha}`),
    drawImage: (img: HTMLImageElement, ...r: number[]) => {
      images.push(img);
      const name = img.src.startsWith('data:') ? 'svg' : img.src.split('/').pop();
      log.push(`image ${name} [${r.join(',')}] α${g.globalAlpha}`);
    },
  };
  return { g, log, images };
}

let ctx: ReturnType<typeof recordingContext>;
let tiltSeenWhileMeasuring: string | undefined;

const byId = (id: string) => document.getElementById(id) as HTMLElement;

function canvas(width = 2880, height = 1800) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function layOut(layout: Record<string, Box>) {
  rects.clear();
  for (const [id, box] of Object.entries(layout)) rects.set(byId(id), box);
}

beforeEach(() => {
  document.body.innerHTML = PAGE;
  for (const id of ['logo', 'broken']) Object.defineProperty(byId(id), 'complete', { value: true });
  Object.defineProperty(byId('loading'), 'complete', { value: false });
  layOut(LAYOUT);
  ctx = recordingContext();
  tiltSeenWhileMeasuring = undefined;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.id === 'page') tiltSeenWhileMeasuring = byId('tilt').style.transform;
    return domRect(rects.get(this) ?? [0, 0, 0, 0]);
  });
  vi.spyOn(document, 'createRange').mockImplementation(fakeRange);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ctx.g) as never);
  Object.defineProperty(HTMLImageElement.prototype, 'decode', {
    configurable: true,
    value(this: HTMLImageElement) {
      return this.src.endsWith('broken.png') ? Promise.reject(new Error('broken')) : Promise.resolve();
    },
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLImageElement.prototype as { decode?: unknown }).decode;
  document.body.innerHTML = '';
});

const lines = (prefix: string) => ctx.log.filter((l) => l.startsWith(prefix));

describe('paintLanding', () => {
  it('measures the page untilted, then puts its tilt back', async () => {
    await paintLanding(byId('page'), canvas());
    expect(tiltSeenWhileMeasuring).toBe('none');
    expect(byId('tilt').style.transform).toBe('rotateX(54deg)');
  });

  it('stretches the page over the whole canvas', async () => {
    await paintLanding(byId('page'), canvas());
    expect(ctx.log[0]).toBe('transform 2,0,0,2,0,0');
  });

  it('paints the boxes relative to the page, in document order', async () => {
    await paintLanding(byId('page'), canvas());
    expect([...lines('fill'), ...lines('stroke')].slice(0, 3)).toEqual([
      'fill rgb(244, 242, 238) [0,0,1440,900,0] α1',
      'fill rgba(3, 6, 20, 0.35) [505,455,240,60,8] α1',
      'fill rgb(255, 165, 31) [500,450,240,60,8] α1',
    ]);
  });

  it('draws borders inside the edge, dashed or solid', async () => {
    await paintLanding(byId('page'), canvas());
    expect(lines('stroke').slice(0, 2)).toEqual([
      'stroke rgb(255, 165, 31) w2 dash[6,4] [25,25,1390,850,12] α1',
      'stroke rgb(11, 20, 51) w1 dash[] [1200.5,750.5,99,99,0] α1',
    ]);
  });

  it('draws the gold button: its hard shadow under the fill, its inset rings over it, its blurred shadow left out', async () => {
    await paintLanding(byId('page'), canvas());
    const button = ctx.log.filter((l) => l.includes('240,60,8') || l.includes('237,57,8') || l.includes('236,56,8'));
    expect(button).toEqual([
      'fill rgba(3, 6, 20, 0.35) [505,455,240,60,8] α1',
      'fill rgb(255, 165, 31) [500,450,240,60,8] α1',
      'stroke rgba(11, 20, 51, 0.55) w4 dash[] [502,452,236,56,8] α1',
      'stroke rgb(255, 165, 31) w3 dash[] [501.5,451.5,237,57,8] α1',
    ]);
  });

  it('writes every word where the page laid it out, on its baseline, faded with its parents', async () => {
    await paintLanding(byId('page'), canvas());
    expect(lines('text')).toEqual([
      'text Entrer 500,464 normal 600 16px Inter rgb(11, 20, 51) ls1px alphabetic α1',
      'text Nous 300,364 italic 400 17px Inter, sans-serif rgb(11, 20, 51) ls0px alphabetic α0.5',
      'text revenons 350,364 italic 400 17px Inter, sans-serif rgb(11, 20, 51) ls0px alphabetic α0.5',
      'text de 440,364 italic 400 17px Inter, sans-serif rgb(11, 20, 51) ls0px alphabetic α0.5',
      'text 2046 470,364 italic 400 17px Inter, sans-serif rgb(11, 20, 51) ls0px alphabetic α0.5',
    ]);
  });

  it('skips hidden elements and words with no box', async () => {
    await paintLanding(byId('page'), canvas());
    expect(ctx.log.join('\n')).not.toMatch(/caché|fantôme|rgb\(0, 0, 0\)/);
  });

  it('draws icons and loaded images, leaving out broken and unfinished ones', async () => {
    await paintLanding(byId('page'), canvas());
    expect(lines('image')).toEqual(['image svg [1100,50,24,24] α1', 'image logo.png [50,20,80,40] α1']);
  });

  it('turns an icon into a standalone SVG with its computed paint', async () => {
    await paintLanding(byId('page'), canvas());
    const src = ctx.images[0].src;
    expect(src.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    const svg = decodeURIComponent(src.slice(src.indexOf(',') + 1));
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="24"');
    expect(svg).toContain('height="24"');
    expect(svg).toContain('fill="rgb(255, 165, 31)"');
    expect(svg).toContain('stroke="rgb(11, 20, 51)"');
    expect(svg).toContain('stroke-width="2"');
    expect(svg).not.toMatch(/<svg[^>]* style=/);
  });

  it('leaves the canvas fully opaque for the next painter', async () => {
    await paintLanding(byId('page'), canvas());
    expect(ctx.g.globalAlpha).toBe(1);
  });

  it('paints nothing for a page with no size, and still restores the tilt', async () => {
    layOut({ ...LAYOUT, page: [0, 0, 0, 0] });
    await paintLanding(byId('page'), canvas());
    expect(ctx.log).toEqual([]);
    expect(byId('tilt').style.transform).toBe('rotateX(54deg)');
  });

  it('gives up quietly without a 2D context', async () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null);
    await expect(paintLanding(byId('page'), canvas())).resolves.toBeUndefined();
    expect(ctx.log).toEqual([]);
  });

  it('paints a page that has no tilt wrapper', async () => {
    const page = document.createElement('div');
    page.style.backgroundColor = 'rgb(11, 20, 51)';
    rects.set(page, [0, 0, 720, 450]);
    await paintLanding(page, canvas(1440, 900));
    expect(ctx.log).toEqual(['transform 2,0,0,2,0,0', 'fill rgb(11, 20, 51) [0,0,720,450,0] α1']);
  });
});
