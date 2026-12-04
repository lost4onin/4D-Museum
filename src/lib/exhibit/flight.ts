import { SCENE } from '@/lib/scene/config';
import { easeOutCubic } from '@/lib/scene/motion';

export type Vec3 = { x: number; y: number; z: number };

/** The clicked item's trip from its column into the panel's vitrine and back. */
export type FlightState =
  | { status: 'idle' }
  | { status: 'flyingIn' | 'open' | 'flyingOut'; id: string; startedAt: number };

export type FlightEvent =
  | { type: 'select'; id: string; now: number }
  | { type: 'close'; now: number }
  | { type: 'arrived' }
  | { type: 'returned' };

function onSelect(s: FlightState, id: string, now: number, reduced: boolean): FlightState {
  if (s.status !== 'idle') return s; // one exhibit at a time
  return { status: reduced ? 'open' : 'flyingIn', id, startedAt: now };
}

function onClose(s: FlightState, now: number, reduced: boolean): FlightState {
  if (s.status !== 'flyingIn' && s.status !== 'open') return s;
  return reduced ? { status: 'idle' } : { status: 'flyingOut', id: s.id, startedAt: now };
}

/** With reduced motion there is no flight: select opens at once and close goes straight back to idle. */
export function flightReducer(s: FlightState, e: FlightEvent, reduced: boolean): FlightState {
  switch (e.type) {
    case 'select':
      return onSelect(s, e.id, e.now, reduced);
    case 'close':
      return onClose(s, e.now, reduced);
    case 'arrived':
      return s.status === 'flyingIn' ? { ...s, status: 'open' } : s;
    case 'returned':
      return s.status === 'flyingOut' ? { status: 'idle' } : s;
  }
}

/** Flight progress 0 → 1, eased out, over SCENE.flight.ms. */
export function flightT(elapsedMs: number): number {
  return easeOutCubic(Math.min(1, Math.max(0, elapsedMs / SCENE.flight.ms)));
}

/** Quadratic Bézier from `from` to `to`, its control point `lift` metres above the midpoint. */
export function arcPoint(t: number, from: Vec3, to: Vec3, lift: number): Vec3 {
  const u = 1 - t;
  const c = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + lift, z: (from.z + to.z) / 2 };
  const at = (k: 'x' | 'y' | 'z') => u * u * from[k] + 2 * u * t * c[k] + t * t * to[k];
  return { x: at('x'), y: at('y'), z: at('z') };
}
