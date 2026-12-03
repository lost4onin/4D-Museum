/** Helpers for painting the landing page into the entrance mat's canvas. */

export type BoxShadow = { color: string; x: number; y: number; blur: number; spread: number; inset: boolean };

/** [start, end) of every run of non-space characters. */
export function wordRanges(text: string): [number, number][] {
  return Array.from(text.matchAll(/\S+/g), (m) => [m.index, m.index + m[0].length]);
}

/** Splits a list on commas that are not inside parentheses. */
function splitTopLevel(value: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      parts.push(value.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(value.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

const COLOR_FN = /(?:rgba?|hsla?)\([^)]*\)/i;

function parseShadow(raw: string): BoxShadow {
  const fn = COLOR_FN.exec(raw)?.[0];
  const rest = fn ? raw.replace(fn, ' ') : raw;
  const lengths: number[] = [];
  let color = fn ?? 'transparent';
  let inset = false;
  for (const token of rest.split(/\s+/).filter(Boolean)) {
    if (token === 'inset') inset = true;
    else if (/^-?[\d.]+(px)?$/.test(token)) lengths.push(Number.parseFloat(token));
    else color = token;
  }
  const [x = 0, y = 0, blur = 0, spread = 0] = lengths;
  return { color, x, y, blur, spread, inset };
}

/** Parses a computed `box-shadow` value; the first shadow in the list is drawn on top. */
export function parseBoxShadows(value: string): BoxShadow[] {
  if (!value || value === 'none') return [];
  return splitTopLevel(value).map(parseShadow);
}

/** False for colours that paint nothing. */
export function isPainted(color: string): boolean {
  if (!color || color === 'transparent') return false;
  const alpha = /rgba\([^)]*,\s*([\d.]+)\s*\)/i.exec(color);
  return !alpha || Number.parseFloat(alpha[1]) > 0;
}

export function fontShorthand(s: Readonly<{ fontStyle: string; fontWeight: string; fontSize: string; fontFamily: string }>) {
  return `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
}

/** Canvas pixels per CSS pixel: 2×, capped so the longest edge stays within 4096 px. */
export function matCanvasScale(width: number, height: number): number {
  return Math.min(2, 4096 / Math.max(width, height));
}
