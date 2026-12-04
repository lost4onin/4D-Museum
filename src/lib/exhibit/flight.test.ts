import { describe, expect, it } from 'vitest';
import { arcPoint, flightReducer, flightT, type FlightState } from './flight';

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
