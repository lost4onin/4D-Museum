import { describe, expect, it } from 'vitest';
import { SCENE } from './config';
import {
  IONIC,
  atticBaseProfile,
  bakedAO,
  echinusProfile,
  echinusRadiusAt,
  entasisRadius,
  fluteDepthAt,
  fluteFade,
  fluteProfile,
  fluteSamples,
  inScotia,
  pulvinusProfile,
  shaftRadius,
  volutePoints,
} from './ionic';

describe('entasis', () => {
  it('keeps the lower third straight, then narrows by 14 % on a convex curve', () => {
    expect(entasisRadius(0)).toBe(SCENE.column.shaftR);
    expect(entasisRadius(1 / 3)).toBe(SCENE.column.shaftR);
    expect(entasisRadius(1)).toBeCloseTo(SCENE.column.shaftR * 0.86);
    // Convex: the radius drops faster near the top.
    const d1 = entasisRadius(0.5) - entasisRadius(0.6);
    const d2 = entasisRadius(0.9) - entasisRadius(1);
    expect(d2).toBeGreaterThan(d1);
  });

  it('flares into the base and under the astragal', () => {
    expect(shaftRadius(IONIC.shaftFrom)).toBeCloseTo(SCENE.column.shaftR + IONIC.flare.bottom);
    expect(shaftRadius(IONIC.shaftTo)).toBeCloseTo(SCENE.column.shaftR * 0.86 + IONIC.flare.top);
    expect(shaftRadius(1)).toBeCloseTo(entasisRadius((1 - IONIC.shaftFrom) / (IONIC.shaftTo - IONIC.shaftFrom)));
  });
});

describe('flutes', () => {
  it('leave a flat fillet between flutes and are deepest at their centre', () => {
    expect(fluteProfile(0)).toBe(0);
    expect(fluteProfile(0.05)).toBe(0);
    expect(fluteProfile(0.5)).toBe(1);
    expect(fluteProfile(0.3)).toBeGreaterThan(0);
    expect(fluteProfile(1.5)).toBe(1);
  });

  it('are about 2 cm deep on the lower shaft', () => {
    expect(fluteDepthAt(0.26)).toBeGreaterThan(0.015);
    expect(fluteDepthAt(0.26)).toBeLessThan(0.025);
  });

  it('fade out at both ends of the shaft', () => {
    expect(fluteFade(IONIC.shaftFrom)).toBe(0);
    expect(fluteFade(IONIC.shaftTo)).toBe(0);
    expect(fluteFade(1)).toBe(1);
  });

  it('are sampled edge to edge', () => {
    const s = fluteSamples(8);
    expect(s).toHaveLength(10);
    expect(fluteProfile(s[0])).toBe(0);
    expect(fluteProfile(s[9])).toBe(0);
    expect(s.every((v, i) => i === 0 || v > s[i - 1])).toBe(true);
  });
});

describe('attic base', () => {
  const pts = atticBaseProfile();

  it('runs from the plinth into the shaft', () => {
    expect(pts[0][1]).toBe(IONIC.plinthTop);
    expect(pts.at(-1)).toEqual([shaftRadius(IONIC.shaftFrom), IONIC.shaftFrom]);
    expect(pts.every((p, i) => i === 0 || p[1] >= pts[i - 1][1] - 1e-9)).toBe(true);
  });

  it('stays inside the plinth', () => {
    expect(Math.max(...pts.map((p) => p[0]))).toBeLessThan(SCENE.column.plinth / 2);
  });

  it('has a concave scotia between its two tori', () => {
    const scotia = pts.filter((p) => inScotia(p[1]));
    expect(scotia.length).toBeGreaterThan(3);
    expect(Math.min(...scotia.map((p) => p[0]))).toBeLessThan(0.3);
  });
});

describe('echinus', () => {
  it('swells out from the astragal and closes at the axis', () => {
    const pts = echinusProfile();
    expect(pts[0][0]).toBeCloseTo(shaftRadius(IONIC.shaftTo));
    expect(pts.at(-2)?.[0]).toBeCloseTo(shaftRadius(IONIC.shaftTo) + IONIC.echinus.out);
    expect(pts.at(-1)?.[0]).toBe(0);
    expect(echinusRadiusAt(IONIC.echinus.to)).toBeCloseTo(shaftRadius(IONIC.shaftTo) + IONIC.echinus.out);
    expect(echinusRadiusAt(IONIC.echinus.from)).toBeCloseTo(shaftRadius(IONIC.shaftTo));
  });
});

describe('volutePoints', () => {
  it('spirals from the top in to the eye', () => {
    const { outer, inner } = volutePoints(140);
    expect(outer[0][0]).toBeCloseTo(0);
    expect(outer[0][1]).toBeCloseTo(IONIC.volute.r0);
    const end = outer.at(-1)!;
    expect(Math.hypot(end[0], end[1])).toBeCloseTo(IONIC.volute.rEye);
    expect(inner).toHaveLength(outer.length);
  });

  it('turns outward first, and the left volute mirrors the right', () => {
    const right = volutePoints(140).outer;
    const left = volutePoints(140, true).outer;
    expect(right[5][0]).toBeGreaterThan(0);
    expect(left[5][0]).toBeCloseTo(-right[5][0]);
  });

  it('never lets a turn touch the next one', () => {
    const { outer, inner } = volutePoints(140);
    const perTurn = 140 / IONIC.volute.turns;
    for (let i = Math.ceil(perTurn); i < outer.length; i++) {
      const rOuter = Math.hypot(...outer[i]);
      const rInnerBefore = Math.hypot(...inner[i - Math.round(perTurn)]);
      expect(rOuter).toBeLessThan(rInnerBefore);
    }
  });
});

describe('pulvinus', () => {
  it('is pinched at the waist and closed at both faces', () => {
    const pts = pulvinusProfile(12);
    expect(pts[0]).toEqual([0, -IONIC.pulvinus.halfZ]);
    expect(pts.at(-1)).toEqual([0, IONIC.pulvinus.halfZ]);
    expect(pts[7][0]).toBeCloseTo(IONIC.pulvinus.rWaist);
    expect(pts[1][0]).toBeCloseTo(IONIC.pulvinus.rEnd);
  });
});

describe('bakedAO', () => {
  it('darkens the foot, the undersides and the local hollows', () => {
    expect(bakedAO(2, 1)).toBeCloseTo(1);
    expect(bakedAO(0, 1)).toBeCloseTo(0.7);
    expect(bakedAO(2, -1)).toBeCloseTo(0.8);
    expect(bakedAO(2, 1, 0.6)).toBeCloseTo(0.6);
  });
});
