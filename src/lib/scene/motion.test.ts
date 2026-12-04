import { describe, expect, it } from 'vitest';
import { bobOffset, darknessAt, darknessTarget, easeOutCubic, hoverAngle } from './motion';

describe('bobOffset', () => {
  it('bobs ±6 cm on a 3 s loop', () => {
    expect(bobOffset(0, false)).toBeCloseTo(0);
    expect(bobOffset(0.75, false)).toBeCloseTo(0.06);
    expect(bobOffset(2.25, false)).toBeCloseTo(-0.06);
    expect(bobOffset(3, false)).toBeCloseTo(0);
  });

  it('stays still with reduced motion', () => {
    expect(bobOffset(1.3, true)).toBe(0);
  });
});

describe('hoverAngle', () => {
  it('turns once every 6 s', () => {
    expect(hoverAngle(3)).toBeCloseTo(Math.PI);
    expect(hoverAngle(6)).toBeCloseTo(0);
    expect(hoverAngle(1.5)).toBeCloseTo(Math.PI / 2);
  });
});

describe('easeOutCubic', () => {
  it('eases out from 0 to 1', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875);
    expect(easeOutCubic(1)).toBe(1);
  });
});

describe('darknessTarget', () => {
  it('darkens on arrival, by scroll or by distance to the final item', () => {
    expect(darknessTarget(0.9, 8)).toBe(0);
    expect(darknessTarget(0.93, 7)).toBeCloseTo(0.86);
    expect(darknessTarget(0.9, 5.5)).toBeCloseTo(0.86);
  });
});

describe('darknessAt', () => {
  it('fades linearly over 1.2 s both ways', () => {
    expect(darknessAt(0, 0.86, 0.6, false)).toBeCloseTo(0.43);
    expect(darknessAt(0, 0.86, 5, false)).toBeCloseTo(0.86);
    expect(darknessAt(0.86, 0, 0.6, false)).toBeCloseTo(0.43);
  });

  it('switches instantly with reduced motion', () => {
    expect(darknessAt(0, 0.86, 0, true)).toBeCloseTo(0.86);
  });
});
