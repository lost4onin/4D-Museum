import { projectToScreen, type ScreenPoint } from '@/lib/scene/projection';
import { SCENE } from '@/lib/scene/config';

/** Orange-soapstone messages: a hand-left note by a column, rated by passers-by. Homage, in French and deadpan. */
export interface SoapstoneSpot {
  id: string;
  text: string;
  /** Nth work on the left side of the road (0-based). */
  leftIndex: number;
}

export const SOAPSTONES: readonly SoapstoneSpot[] = [
  { id: 'murs', text: 'Pas de murs ici : que des idées', leftIndex: 0 },
  { id: 'verite', text: 'Vérité droit devant', leftIndex: 1 },
  { id: 'source', text: 'Source ? Toujours demander la source', leftIndex: 2 },
  { id: 'futur', text: 'Attention : futur imaginé, ne pas confondre', leftIndex: 4 },
  { id: 'courage', text: 'Courage, 2046 n’est plus très loin', leftIndex: 5 },
  { id: 'doute', text: 'Essayez le doute', leftIndex: 6 },
];

/** Metres from the camera within which a message is shown, and where it starts to fade. */
export const VISIBLE = { min: 2.5, max: 17, fade: 12 };

export interface SoapstoneWorld {
  x: number;
  d: number;
}

/** The message hangs on the road side of the column, a little before it, at 1 m. */
export function soapstoneWorld(columnD: number, side: -1 | 1): SoapstoneWorld {
  return { x: side * (SCENE.exhibits.pillarX - 1.1), d: columnD - 1.6 };
}

export interface SoapstoneView extends ScreenPoint {
  opacity: number;
}

/** Screen position and opacity, or null when it is behind, too near, too far or off screen. */
export function soapstoneView(world: SoapstoneWorld, camD: number, f: number, w: number, h: number): SoapstoneView | null {
  const r = world.d - camD;
  if (r < VISIBLE.min || r > VISIBLE.max) return null;
  const p = projectToScreen({ x: world.x, y: 1 - SCENE.eyeHeight, d: world.d }, camD, f, w, h);
  if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h) return null;
  const opacity = r <= VISIBLE.fade ? 1 : 1 - (r - VISIBLE.fade) / (VISIBLE.max - VISIBLE.fade);
  return { ...p, opacity };
}

/** What a visitor has rated on this device, and how many times each message was appreciated. */
export interface Appreciations {
  counts: Record<string, number>;
}

export const APPRECIATION_KEY = 'musee2046.soapstone';

export function parseAppreciations(raw: string | null): Appreciations {
  try {
    const data = JSON.parse(raw ?? '{}') as { counts?: Record<string, unknown> };
    const counts: Record<string, number> = {};
    for (const [k, v] of Object.entries(data.counts ?? {})) if (typeof v === 'number' && v >= 0) counts[k] = Math.floor(v);
    return { counts };
  } catch {
    return { counts: {} };
  }
}

export const appreciate = (state: Appreciations, id: string): Appreciations => ({ counts: { ...state.counts, [id]: (state.counts[id] ?? 0) + 1 } });

/** Honest wording: the count is this device's own, not a crowd's. */
export function appreciationLabel(n: number): string {
  if (n === 0) return 'Gardé sur cet appareil, juste pour vous';
  if (n === 1) return 'Vous l’avez apprécié';
  return `Vous l’avez apprécié ${n} fois`;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface CardPlacement {
  /** Horizontal shift (px) from centred on the glyph, to keep the card inside the viewport. */
  shift: number;
  side: 'above' | 'below';
}

const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

/**
 * Where a message card goes: centred on its glyph, pushed sideways to stay `margin` px inside the viewport, above the glyph
 * unless that runs off the top or covers one of the `avoid` boxes (plaques, the toast), then below.
 */
export function placeCard(
  glyph: { x: number; y: number },
  card: { w: number; h: number },
  view: { w: number; h: number },
  avoid: readonly Box[] = [],
  margin = 8,
  gap = 44,
): CardPlacement {
  const centred = glyph.x - card.w / 2;
  const left = Math.max(margin, Math.min(view.w - margin - card.w, centred));
  const shift = left - centred;
  const above: Box = { left, right: left + card.w, top: glyph.y - gap - card.h, bottom: glyph.y - gap };
  const below: Box = { left, right: left + card.w, top: glyph.y + gap - 14, bottom: glyph.y + gap - 14 + card.h };
  const fits = (b: Box) => b.top >= margin && b.bottom <= view.h - margin && !avoid.some((a) => overlaps(a, b));
  if (fits(above)) return { shift, side: 'above' };
  if (fits(below)) return { shift, side: 'below' };
  const room = (b: Box) => (b.top < margin ? b.top - margin : 0) + (b.bottom > view.h - margin ? view.h - margin - b.bottom : 0);
  return { shift, side: room(above) >= room(below) ? 'above' : 'below' };
}

/** True when the glyph (a disc of `size` px centred on `at`, plus its tag below) would sit under one of the boxes (plaque labels). */
export function underLabel(at: { x: number; y: number }, boxes: readonly Box[], size = 44): boolean {
  const glyph: Box = { left: at.x - size / 2, right: at.x + size / 2, top: at.y - size / 2, bottom: at.y + size * 1.2 };
  return boxes.some((b) => overlaps(b, glyph));
}
