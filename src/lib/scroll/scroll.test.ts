import { describe, expect, it } from 'vitest';
import { cameraD, dropAngleDeg, landingOpacity, phaseOf, progressForD, progressFromScroll, walkFraction, walkYear } from './scroll';

describe('progressFromScroll', () => {
  it('maps the scroll position to 0..1', () => {
    expect(progressFromScroll(0, 10000, 900)).toBe(0);
    expect(progressFromScroll(4550, 10000, 900)).toBeCloseTo(0.5);
    expect(progressFromScroll(9100, 10000, 900)).toBe(1);
  });

  it('clamps iOS rubber-band overscroll and jumps past the end', () => {
    expect(progressFromScroll(-50, 10000, 900)).toBe(0);
    expect(progressFromScroll(99999, 10000, 900)).toBe(1);
  });

  it('returns 0 when there is nothing to scroll', () => {
    expect(progressFromScroll(0, 900, 900)).toBe(0);
  });
});

describe('phaseOf', () => {
  it('splits drop, walk and arrival at 0.12 and 0.92', () => {
    expect(phaseOf(0.05)).toBe('drop');
    expect(phaseOf(0.12)).toBe('walk');
    expect(phaseOf(0.5)).toBe('walk');
    expect(phaseOf(0.92)).toBe('arrival');
    expect(phaseOf(0.95)).toBe('arrival');
  });
});

describe('dropAngleDeg', () => {
  it('lays the landing flat (90°) by the time the cross-fade starts', () => {
    expect(dropAngleDeg(0)).toBe(0);
    expect(dropAngleDeg(0.05)).toBeCloseTo(45);
    expect(dropAngleDeg(0.1)).toBe(90);
  });

  it('keeps the landing flat on the mat during the cross-fade and after', () => {
    expect(dropAngleDeg(0.11)).toBe(90);
    expect(dropAngleDeg(0.5)).toBe(90);
  });
});

describe('landingOpacity', () => {
  it('fades out only at the end of the tilt', () => {
    expect(landingOpacity(0.05, false)).toBe(1);
    expect(landingOpacity(0.11, false)).toBeCloseTo(0.5);
    expect(landingOpacity(0.12, false)).toBe(0);
    expect(landingOpacity(0.5, false)).toBe(0);
  });

  it('cross-fades over the whole drop with reduced motion', () => {
    expect(landingOpacity(0, true)).toBe(1);
    expect(landingOpacity(0.025, true)).toBeCloseTo(0.5);
    expect(landingOpacity(0.06, true)).toBe(0);
    expect(landingOpacity(0.12, true)).toBe(0);
  });
});

describe('cameraD', () => {
  it('stays at the hinge during the drop, walks to 42.5 m, then holds', () => {
    expect(cameraD(0, 3.12)).toBeCloseTo(-3.12);
    expect(cameraD(0.12, 3.12)).toBeCloseTo(-3.12);
    expect(cameraD(0.52, 3.12)).toBeCloseTo(19.69);
    expect(cameraD(0.92, 3.12)).toBeCloseTo(42.5);
    expect(cameraD(1, 3.12)).toBeCloseTo(42.5);
  });
});

describe('walkFraction and walkYear', () => {
  it('starts the timeline at 2006 when the drop ends and reaches 2046 at the end of the scroll', () => {
    expect(walkFraction(0)).toBe(0);
    expect(walkFraction(0.12)).toBe(0);
    expect(walkFraction(1)).toBe(1);
    expect(walkYear(0.05)).toBe(2006);
    expect(walkYear(0.56)).toBe(2026);
    expect(walkYear(1)).toBe(2046);
  });
});

describe('progressForD', () => {
  it('is the inverse of cameraD along the walk', () => {
    for (const d of [0, 10, 25.5, 42.5]) expect(cameraD(progressForD(d, 3.12), 3.12)).toBeCloseTo(d);
  });

  it('clamps to the walk for distances before the hinge or past its end', () => {
    expect(progressForD(-10, 3.12)).toBeCloseTo(0.12);
    expect(progressForD(80, 3.12)).toBeCloseTo(0.92);
  });
});
