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
  { id: 'verite', text: 'Vérité droit devant', leftIndex: 1 },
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

export function appreciationLabel(n: number): string {
  if (n === 0) return 'Aucune appréciation, pour l’instant';
  return `${n} appréciation${n > 1 ? 's' : ''}`;
}
