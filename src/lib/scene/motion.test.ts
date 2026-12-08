import { describe, expect, it } from 'vitest';
import { bobOffset, bobPeriod, bobPhase, darknessAt, darknessTarget, easeOutCubic, hoverAngle, hoverSpinRate } from './motion';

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

describe('bobPeriod and bobPhase', () => {
  it('spreads periods between 3 and 3.6 s', () => {
    for (let i = 0; i < 16; i++) {
      expect(bobPeriod(i)).toBeGreaterThanOrEqual(3);
      expect(bobPeriod(i)).toBeLessThan(3.6);
    }
    expect(bobPeriod(1)).not.toBeCloseTo(bobPeriod(2));
  });

  it('gives neighbours different phases within their loop', () => {
    const phases = Array.from({ length: 16 }, (_, i) => bobPhase(i, 3));
    for (const p of phases) {
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(3);
    }
    for (let i = 1; i < 16; i++) expect(Math.abs(phases[i] - phases[i - 1])).toBeGreaterThan(0.3);
    expect(bobPhase(3)).toBeLessThan(bobPeriod(3));
  });

  it('bobs on a given period', () => {
    expect(bobOffset(0.9, false, 3.6)).toBeCloseTo(0.06);
  });
});

describe('hoverSpinRate', () => {
  it('eases in to one turn per 6 s over half a second', () => {
    expect(hoverSpinRate(0)).toBe(0);
    expect(hoverSpinRate(0.25)).toBeCloseTo(Math.PI / 6);
    expect(hoverSpinRate(0.5)).toBeCloseTo(Math.PI / 3);
    expect(hoverSpinRate(4)).toBeCloseTo(Math.PI / 3);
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
