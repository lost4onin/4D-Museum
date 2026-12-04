import { describe, expect, it } from 'vitest';
import { arcPoint, flightPose, flightReducer, flightT, settleAngle, vitrineAnchor, type FlightState } from './flight';

const idle: FlightState = { status: 'idle' };
const flying: FlightState = { status: 'flyingIn', id: 'a', startedAt: 0 };
const open: FlightState = { status: 'open', id: 'a', startedAt: 0 };

describe('flightReducer', () => {
  it('starts a flight when an exhibit is selected', () => {
    expect(flightReducer(idle, { type: 'select', id: 'a', now: 0 }, false)).toEqual({ status: 'flyingIn', id: 'a', startedAt: 0 });
  });

  it('opens straight away with reduced motion', () => {
    expect(flightReducer(idle, { type: 'select', id: 'a', now: 0 }, true)).toMatchObject({ status: 'open', id: 'a' });
  });

  it('ignores another selection while an item is flying or open', () => {
    expect(flightReducer(flying, { type: 'select', id: 'b', now: 10 }, false)).toBe(flying);
    expect(flightReducer(open, { type: 'select', id: 'b', now: 5 }, false)).toBe(open);
  });

  it('flies back when closed mid-flight, from the moment of closing', () => {
    expect(flightReducer(flying, { type: 'close', now: 300 }, false)).toEqual({ status: 'flyingOut', id: 'a', startedAt: 300 });
  });

  it('opens the panel when the item arrives in the vitrine', () => {
    expect(flightReducer(flying, { type: 'arrived' }, false)).toEqual({ status: 'open', id: 'a', startedAt: 0 });
  });

  it('goes straight back to idle when closed with reduced motion', () => {
    expect(flightReducer(open, { type: 'close', now: 5 }, true)).toEqual(idle);
  });

  it('returns to idle once the item is back on its column', () => {
    expect(flightReducer({ status: 'flyingOut', id: 'a', startedAt: 0 }, { type: 'returned' }, false)).toEqual(idle);
  });

  it('ignores events that do not apply to the current state', () => {
    expect(flightReducer(idle, { type: 'close', now: 0 }, false)).toBe(idle);
    expect(flightReducer(idle, { type: 'arrived' }, false)).toBe(idle);
    expect(flightReducer(open, { type: 'returned' }, false)).toBe(open);
  });
});

describe('flightT', () => {
  it('eases out over the 0.7 s flight', () => {
    expect(flightT(0)).toBe(0);
    expect(flightT(350)).toBeCloseTo(0.875);
    expect(flightT(900)).toBe(1);
  });
});

describe('arcPoint', () => {
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 2, y: 0, z: -4 };

  it('starts at the column and ends in the vitrine', () => {
    expect(arcPoint(0, a, b, 1.2)).toEqual(a);
    expect(arcPoint(1, a, b, 1.2)).toEqual(b);
  });

  it('lifts the item at mid-flight', () => {
    const mid = arcPoint(0.5, a, b, 1.2);
    expect(mid.x).toBeCloseTo(1);
    expect(mid.y).toBeCloseTo(0.6);
    expect(mid.z).toBeCloseTo(-2);
  });
});

describe('vitrineAnchor', () => {
  const f = 779.42;
  const rect = { left: 570, top: 250, width: 300, height: 400 };

  it('puts the copy 3 m ahead, centred on the vitrine, its base just above the gold ring', () => {
    const { point } = vitrineAnchor(rect, 10, f, 1440, 900);
    expect(point.x).toBeCloseTo(0);
    expect(point.z).toBeCloseTo(-13);
    expect(point.y).toBeLessThan(0); // below the eye: the ring is under the screen centre
  });

  it('sizes the copy to 55% of the vitrine height at that distance', () => {
    expect(vitrineAnchor(rect, 10, f, 1440, 900).heightM).toBeCloseTo((400 * 0.55 * 3) / f);
  });
});

describe('settleAngle', () => {
  it('turns back the short way to face the visitor', () => {
    expect(settleAngle(1)).toBe(0);
    expect(settleAngle(5)).toBeCloseTo(Math.PI * 2);
  });
});

describe('flightPose', () => {
  const column = { x: -4.6, y: 2.5, z: -10 };
  const vitrine = { p: { x: 0, y: 0.5, z: -3 }, s: 0.4 };

  it('rises off the column at full size and lands in the vitrine at its scale', () => {
    expect(flightPose('flyingIn', 0, column, vitrine, vitrine)).toEqual({ p: column, s: 1 });
    expect(flightPose('flyingIn', 1, column, vitrine, vitrine)).toEqual(vitrine);
  });

  it('shrinks halfway to the vitrine scale at mid-flight', () => {
    expect(flightPose('flyingIn', 0.5, column, vitrine, vitrine).s).toBeCloseTo(0.7);
  });

  it('rests in the vitrine while the panel is open', () => {
    expect(flightPose('open', 0.3, column, vitrine, vitrine)).toBe(vitrine);
  });

  it('flies back from where it was when the panel closed', () => {
    const midway = { p: { x: -2, y: 2, z: -6 }, s: 0.7 };
    expect(flightPose('flyingOut', 0, column, vitrine, midway)).toEqual(midway);
    expect(flightPose('flyingOut', 1, column, vitrine, midway)).toEqual({ p: column, s: 1 });
  });
});
