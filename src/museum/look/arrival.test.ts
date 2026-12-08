import { describe, expect, it } from 'vitest';
import { SCENE } from '@/lib/scene/config';
import { easedDarkness, easeInOutCubic, spotLevel } from './arrival';

const A = SCENE.arrival;

describe('easedDarkness', () => {
  it('eases in and out over the theatre time, and jumps with reduced motion', () => {
    expect(easedDarkness(0, 0.86, 0, false)).toBe(0);
    expect(easedDarkness(0, 0.86, A.easeSeconds / 2, false)).toBeCloseTo(0.43);
    expect(easedDarkness(0, 0.86, A.easeSeconds * 0.1, false)).toBeLessThan(0.86 * 0.1);
    expect(easedDarkness(0, 0.86, 10, false)).toBeCloseTo(0.86);
    expect(easedDarkness(0, 0.86, 0, true)).toBeCloseTo(0.86);
    expect(easeInOutCubic(0.25)).toBeCloseTo(0.0625);
  });
});

describe('spotLevel', () => {
  it('waits for the dark, then opens', () => {
    expect(spotLevel(0, 0, 0.86, A.easeSeconds, false)).toBe(0);
    expect(spotLevel(0, 0, 0.86, A.easeSeconds + A.spotDelay + A.spotRamp / 2, false)).toBeCloseTo(0.5);
    expect(spotLevel(0, 0, 0.86, 10, false)).toBe(1);
    expect(spotLevel(0, 0.86, 0.86, A.spotDelay + A.spotRamp, false)).toBe(1);
  });

  it('closes first and fast when the visitor leaves, and switches instantly with reduced motion', () => {
    expect(spotLevel(1, 0.86, 0, A.spotOff / 2, false)).toBeCloseTo(0.5);
    expect(spotLevel(1, 0.86, 0, A.spotOff, false)).toBe(0);
    expect(spotLevel(0, 0, 0.86, 0, true)).toBe(1);
    expect(spotLevel(1, 0.86, 0, 0, true)).toBe(0);
  });
});
