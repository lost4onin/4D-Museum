import { describe, expect, it } from 'vitest';
import { SCENE } from './config';
import {
  backOut,
  bobWeight,
  emerge,
  emergeFor,
  emergeU,
  fogOpacity,
  glint,
  isRisen,
  itemFade,
  itemLift,
  itemPhase,
  labelShown,
  riseHalflife,
  riseOf,
  rimPulse,
  sinkOffset,
  smootherstep,
  smoothstep,
  uOfRise,
} from './emerge';

describe('emergeU', () => {
  it('is 1 within 13 m, 0 beyond 30 m, linear between', () => {
    expect(emergeU(0)).toBe(1);
    expect(emergeU(13)).toBe(1);
    expect(emergeU(21.5)).toBeCloseTo(0.5);
    expect(emergeU(30)).toBe(0);
    expect(emergeU(45)).toBe(0);
  });

  it('is symmetric, so a passed column sinks by the same curve', () => {
    expect(emergeU(-20)).toBeCloseTo(emergeU(20));
  });
});

describe('riseOf', () => {
  it('is easeOutCubic: 0 → 1, monotonic, flat at the top', () => {
    expect(riseOf(0)).toBe(0);
    expect(riseOf(1)).toBe(1);
    let prev = -1;
    for (let u = 0; u <= 1; u += 0.05) {
      expect(riseOf(u)).toBeGreaterThan(prev);
      prev = riseOf(u);
    }
    expect((riseOf(1) - riseOf(0.999)) / 0.001).toBeLessThan(1e-4);
  });

  it('is 85 % up at 22 m, while still in the haze', () => {
    expect(emerge(22)).toBeCloseTo(0.85, 2);
  });

  it('is inverted by uOfRise', () => {
    for (const u of [0, 0.2, 0.55, 0.9, 1]) expect(uOfRise(riseOf(u))).toBeCloseTo(u, 6);
  });
});

describe('emergeFor', () => {
  it('keeps every column up with reduced motion', () => {
    expect(emergeFor(40, true)).toBe(1);
    expect(emergeFor(40, false)).toBe(0);
  });
});

describe('sinkOffset', () => {
  it('drops a column sinkDepth below the floor when fully sunk', () => {
    expect(sinkOffset(1)).toBe(0);
    expect(sinkOffset(0)).toBeCloseTo(-SCENE.column.sinkDepth);
  });
});

describe('riseHalflife', () => {
  it('rises heavier than it sinks', () => {
    expect(riseHalflife(0.2, 0.8)).toBe(SCENE.emerge.springUp);
    expect(riseHalflife(0.8, 0.2)).toBe(SCENE.emerge.springDown);
  });
});

describe('the item stagger', () => {
  it('waits until the column is 91 % up', () => {
    expect(itemPhase(riseOf(0.5))).toBe(0);
    expect(itemPhase(riseOf(0.55))).toBe(0);
    expect(itemPhase(riseOf(0.775))).toBeCloseTo(0.5);
    expect(itemPhase(1)).toBe(1);
  });

  it('overshoots by about 10 % and settles exactly', () => {
    expect(backOut(0)).toBeCloseTo(0);
    expect(backOut(1)).toBe(1);
    let peak = 0;
    let at = 0;
    for (let v = 0; v <= 1; v += 0.001) {
      if (backOut(v) > peak) {
        peak = backOut(v);
        at = v;
      }
    }
    expect(peak).toBeCloseTo(1.1, 1);
    expect(at).toBeGreaterThan(0.5);
    expect(at).toBeLessThan(0.7);
  });

  it('lifts the item to its float height', () => {
    expect(itemLift(0)).toBeCloseTo(0);
    expect(itemLift(1)).toBeCloseTo(SCENE.float.height);
  });

  it('fades the bob in at the end', () => {
    expect(bobWeight(0.8)).toBe(0);
    expect(bobWeight(1)).toBeCloseTo(1);
    expect(bobWeight(0.9)).toBeCloseTo(0.5);
  });

  it('fades the glow in from half way', () => {
    expect(itemFade(0.5)).toBe(0);
    expect(itemFade(1)).toBe(1);
  });

  it('glints once as the item locks, and not at rest', () => {
    expect(glint(0.6)).toBe(0);
    expect(glint(0.85)).toBeCloseTo(1);
    expect(glint(1)).toBeCloseTo(0);
  });
});

describe('rimPulse', () => {
  it('peaks while the column crosses the floor', () => {
    expect(rimPulse(0)).toBe(0);
    expect(rimPulse(0.25)).toBeCloseTo(1);
    expect(rimPulse(0.5)).toBeCloseTo(0);
    expect(rimPulse(1)).toBeCloseTo(0);
  });
});

describe('easings', () => {
  it('clamp and hit their ends', () => {
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(2)).toBe(1);
    expect(smoothstep(0.5)).toBe(0.5);
    expect(smootherstep(0.5)).toBe(0.5);
    expect(smootherstep(1)).toBe(1);
  });
});

describe('labels and hover', () => {
  it('need the column fully up', () => {
    expect(isRisen(1)).toBe(true);
    expect(isRisen(riseOf(0.9))).toBe(false);
  });

  it('show for risen items ahead within reach', () => {
    expect(labelShown(5, 1)).toBe(true);
    expect(labelShown(5, 0.5)).toBe(false);
  });

  it('hide items passed or still far, even when every column stands (reduced motion)', () => {
    expect(labelShown(-4.8, 1)).toBe(false);
    expect(labelShown(0.4, 1)).toBe(false);
    expect(labelShown(20, 1)).toBe(false);
  });
});

describe('fogOpacity', () => {
  it('is opaque under 15 m, invisible past 42 m, linear between', () => {
    expect(fogOpacity(10)).toBe(1);
    expect(fogOpacity(28.5)).toBeCloseTo(0.5);
    expect(fogOpacity(50)).toBe(0);
  });
});
