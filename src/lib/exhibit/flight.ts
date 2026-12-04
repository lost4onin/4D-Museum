import { SCENE } from '@/lib/scene/config';
import { easeOutCubic } from '@/lib/scene/motion';
import { screenToWorld, toThreeZ } from '@/lib/scene/projection';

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

export type Rect = { left: number; top: number; width: number; height: number };

/** Distance from the camera at which the copy sits "in" the vitrine. */
const VITRINE_R = 3;

/**
 * Where the flying copy rests in the vitrine (three.js coordinates): `r` metres ahead, centred, its base just above
 * the gold ring (82% down the vitrine); `heightM` is the world height that fills 55% of the vitrine.
 */
export function vitrineAnchor(rect: Rect, camD: number, f: number, w: number, h: number, r = VITRINE_R) {
  const p = screenToWorld(rect.left + rect.width / 2, rect.top + rect.height * 0.82, r, camD, f, w, h);
  return { point: { x: p.x, y: p.y, z: toThreeZ(p.d) }, heightM: (rect.height * 0.55 * r) / f };
}

/** After a hover, the item turns back the short way: to 0 or to a full turn. */
export function settleAngle(angle: number): number {
  return angle > Math.PI ? Math.PI * 2 : 0;
}

/** The copy's place and scale: 1 is its size on the column. */
export type Pose = { p: Vec3; s: number };

/** Exact at both ends, so the copy lands on its targets. */
const mix = (a: number, b: number, t: number) => (1 - t) * a + t * b;

/**
 * Where the flying copy is at eased time t: rising off the column into the vitrine, resting there, or flying back from
 * `leaveFrom`, wherever it was when the panel closed.
 */
export function flightPose(
  status: 'flyingIn' | 'open' | 'flyingOut',
  t: number,
  column: Vec3,
  vitrine: Pose,
  leaveFrom: Pose,
): Pose {
  const lift = SCENE.flight.lift;
  if (status === 'flyingIn') return { p: arcPoint(t, column, vitrine.p, lift), s: mix(1, vitrine.s, t) };
  if (status === 'open') return vitrine;
  return { p: arcPoint(t, leaveFrom.p, column, lift), s: mix(leaveFrom.s, 1, t) };
}
