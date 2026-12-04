import { fontShorthand, isPainted, parseBoxShadows, wordRanges, type BoxShadow } from '@/lib/landing/paint';

type Rect = { x: number; y: number; w: number; h: number };
type Border = { width: number; color: string; dashed: boolean };
type BoxOp = { kind: 'box'; rect: Rect; alpha: number; fill: string; border: Border | null; radius: number; shadows: BoxShadow[] };
type TextOp = { kind: 'text'; x: number; top: number; text: string; font: string; color: string; spacing: string; alpha: number };
type ImageOp = { kind: 'image'; rect: Rect; alpha: number; src: string };
type Op = BoxOp | TextOp | ImageOp;

const SVG_PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-opacity', 'fill-opacity', 'stroke-dasharray', 'opacity'] as const;

function relRect(r: DOMRect, origin: DOMRect): Rect {
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
}

function uniformBorder(s: CSSStyleDeclaration): Border | null {
  const width = Number.parseFloat(s.borderTopWidth);
  if (!width || s.borderTopStyle === 'none') return null;
  return { width, color: s.borderTopColor, dashed: s.borderTopStyle === 'dashed' };
}

/** A standalone SVG image with currentColor and CSS variables resolved, since a data URL sees no page styles. */
function svgSource(svg: SVGSVGElement, rect: Rect): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...svg.querySelectorAll('*')];
  const to = [clone, ...clone.querySelectorAll('*')];
  from.forEach((el, i) => {
    const s = getComputedStyle(el);
    for (const prop of SVG_PAINT) to[i].setAttribute(prop, s.getPropertyValue(prop).replace(/px$/, ''));
  });
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(rect.w));
  clone.setAttribute('height', String(rect.h));
  clone.removeAttribute('style');
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
}

function collectText(node: Text, origin: DOMRect, alpha: number, ops: Op[]) {
  const parent = node.parentElement;
  if (!parent) return;
  const s = getComputedStyle(parent);
  const font = fontShorthand(s);
  const spacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
  const range = document.createRange();
  for (const [start, end] of wordRanges(node.data)) {
    range.setStart(node, start);
    range.setEnd(node, end);
    const r = range.getBoundingClientRect();
    if (r.width === 0) continue;
    ops.push({ kind: 'text', x: r.left - origin.left, top: r.top - origin.top, text: node.data.slice(start, end), font, color: s.color, spacing, alpha });
  }
}

const hasArea = (r: Rect) => r.w > 0 && r.h > 0;

/** An SVG or image drawn as a picture, or undefined when `el` is neither. */
function pictureOp(el: Element, rect: Rect, alpha: number): ImageOp | null | undefined {
  if (el instanceof SVGSVGElement) return hasArea(rect) ? { kind: 'image', rect, alpha, src: svgSource(el, rect) } : null;
  if (el instanceof HTMLImageElement) {
    return el.complete && hasArea(rect) ? { kind: 'image', rect, alpha, src: el.currentSrc || el.src } : null;
  }
  return undefined;
}

/** The element's own box (background, border, hard shadows), or null when it paints nothing. */
function boxOp(s: CSSStyleDeclaration, rect: Rect, alpha: number): BoxOp | null {
  const fill = isPainted(s.backgroundColor) ? s.backgroundColor : '';
  const border = uniformBorder(s);
  const shadows = parseBoxShadows(s.boxShadow).filter((sh) => sh.blur === 0 && isPainted(sh.color));
  if (!(fill || border || shadows.length) || !hasArea(rect)) return null;
  return { kind: 'box', rect, alpha, fill, border, radius: Number.parseFloat(s.borderTopLeftRadius) || 0, shadows };
}

/** Walks the page in paint order (document order, which is how the landing is stacked). */
function collect(el: Element, origin: DOMRect, parentAlpha: number, ops: Op[]) {
  const s = getComputedStyle(el);
  if (s.display === 'none') return;
  const alpha = parentAlpha * Number.parseFloat(s.opacity || '1');
  const rect = relRect(el.getBoundingClientRect(), origin);
  const picture = pictureOp(el, rect, alpha);
  if (picture !== undefined) {
    if (picture) ops.push(picture);
    return;
  }
  const box = boxOp(s, rect, alpha);
  if (box) ops.push(box);
  for (const child of el.childNodes) {
    if (child instanceof Text) collectText(child, origin, alpha, ops);
    else if (child instanceof Element) collect(child, origin, alpha, ops);
  }
}

function roundRect(g: CanvasRenderingContext2D, r: Rect, radius: number) {
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, Math.min(radius, r.w / 2, r.h / 2));
}

function inflate(r: Rect, by: number, dx = 0, dy = 0): Rect {
  return { x: r.x - by + dx, y: r.y - by + dy, w: r.w + 2 * by, h: r.h + 2 * by };
}

function paintBox(g: CanvasRenderingContext2D, op: BoxOp) {
  const outer = op.shadows.filter((sh) => !sh.inset).reverse();
  const inner = op.shadows.filter((sh) => sh.inset).reverse();
  for (const sh of outer) {
    g.fillStyle = sh.color;
    roundRect(g, inflate(op.rect, sh.spread, sh.x, sh.y), op.radius);
    g.fill();
  }
  if (op.fill) {
    g.fillStyle = op.fill;
    roundRect(g, op.rect, op.radius);
    g.fill();
  }
  // Inset rings with no offset or blur, as the gold button uses: a stroke of width `spread` inside the edge.
  for (const sh of inner) {
    g.strokeStyle = sh.color;
    g.lineWidth = sh.spread;
    roundRect(g, inflate(op.rect, -sh.spread / 2), op.radius);
    g.stroke();
  }
  if (op.border) {
    const { width, color, dashed } = op.border;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.setLineDash(dashed ? [width * 3, width * 2] : []);
    roundRect(g, inflate(op.rect, -width / 2), op.radius);
    g.stroke();
    g.setLineDash([]);
  }
}

function paintText(g: CanvasRenderingContext2D, op: TextOp) {
  g.font = op.font;
  g.letterSpacing = op.spacing;
  g.fillStyle = op.color;
  g.textBaseline = 'alphabetic';
  // A text range's box is the font's content area: its top plus the font ascent is the baseline.
  g.fillText(op.text, op.x, op.top + g.measureText(op.text).fontBoundingBoxAscent);
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.src = src;
  try {
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

/**
 * Paints the landing page, as laid out right now, into `canvas` (stretched to the canvas size the caller chose), so
 * the mat on the floor shows exactly what the falling DOM page shows. The page's tilt is removed for the measurement
 * and put back in the same task, so it is never painted untilted.
 */
export async function paintLanding(page: HTMLElement, canvas: HTMLCanvasElement): Promise<void> {
  const tilt = page.parentElement;
  const saved = tilt?.style.transform ?? '';
  if (tilt) tilt.style.transform = 'none';
  const origin = page.getBoundingClientRect();
  const ops: Op[] = [];
  collect(page, origin, 1, ops);
  if (tilt) tilt.style.transform = saved;

  const images = await Promise.all(ops.map((op) => (op.kind === 'image' ? loadImage(op.src) : null)));
  const g = canvas.getContext('2d');
  if (!g || origin.width === 0 || origin.height === 0) return;
  g.setTransform(canvas.width / origin.width, 0, 0, canvas.height / origin.height, 0, 0);
  ops.forEach((op, i) => {
    g.globalAlpha = op.alpha;
    if (op.kind === 'box') paintBox(g, op);
    else if (op.kind === 'text') paintText(g, op);
    else {
      const img = images[i];
      if (img) g.drawImage(img, op.rect.x, op.rect.y, op.rect.w, op.rect.h);
    }
  });
  g.globalAlpha = 1;
}
