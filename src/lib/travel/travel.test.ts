import { describe, expect, it } from 'vitest';
import { flashes, glideMs, planTravel, skipFrame, travelFrame, travelMode, TRAVEL } from './travel';

const FREE = { reduced: false, sinceFlashMs: Infinity };

describe('travelMode', () => {
  it('glides short jumps on the spring, either way', () => {
    expect(travelMode(3, FREE)).toBe('spring');
    expect(travelMode(-14, FREE)).toBe('spring');
  });

  it('turns long jumps into a voyage, or a cross-fade with reduced motion', () => {
    expect(travelMode(30, FREE)).toBe('voyage');
    expect(travelMode(-30, FREE)).toBe('voyage');
    expect(travelMode(30, { ...FREE, reduced: true })).toBe('fade');
  });

  it('never repeats the light within 3 s', () => {
    expect(travelMode(30, { ...FREE, sinceFlashMs: 2999 })).toBe('cut');
    expect(travelMode(30, { ...FREE, sinceFlashMs: 3000 })).toBe('voyage');
    expect(travelMode(30, { reduced: true, sinceFlashMs: 100 })).toBe('cut');
  });
});

describe('glideMs', () => {
  it('opens at once when already there, then grows with the distance within bounds', () => {
    expect(glideMs(0.2)).toBe(0);
    expect(glideMs(1)).toBe(TRAVEL.glideMsMin);
    expect(glideMs(-10)).toBe(1560);
    expect(glideMs(40)).toBe(TRAVEL.glideMsMax);
  });
});

describe('planTravel', () => {
  it('plans a ~2.25 s voyage', () => {
    const plan = planTravel(2, 40, FREE);
    expect(plan).toMatchObject({ mode: 'voyage', forward: true, inMs: 600, totalMs: 2250, tint: 'quartz', countsYears: true });
    expect(flashes(plan)).toBe(true);
  });

  it('ramps slower and through navy out of the dark arrival', () => {
    expect(planTravel(42, 3, { ...FREE, dark: true })).toMatchObject({ inMs: 800, tint: 'navy', forward: false });
  });

  it('plans springs, cuts and fades', () => {
    expect(planTravel(2, 5, FREE)).toMatchObject({ mode: 'spring', countsYears: false });
    expect(flashes(planTravel(2, 5, FREE))).toBe(false);
    expect(planTravel(2, 40, { ...FREE, sinceFlashMs: 0 })).toMatchObject({ mode: 'cut', totalMs: TRAVEL.cutMs });
    expect(planTravel(2, 40, { ...FREE, reduced: true })).toMatchObject({ mode: 'fade', totalMs: 400 });
  });
});

describe('travelFrame: voyage', () => {
  const plan = planTravel(2, 40, FREE);
  const at = (t: number) => travelFrame(plan, t);

  it('starts where the camera is, in no light', () => {
    expect(at(0)).toMatchObject({ d: 2, overlay: 0, exposure: 1, swap: false, done: false });
  });

  it('leans forward and ramps the light to at most 85 % over 600 ms', () => {
    expect(at(300).d).toBeCloseTo(2 + TRAVEL.preRollM / 8);
    expect(at(300).overlay).toBeCloseTo(0.85 / 4);
    expect(at(599).overlay).toBeLessThan(0.85);
    let peak = 0;
    for (let t = 0; t <= plan.totalMs; t += 10) peak = Math.max(peak, at(t).overlay);
    expect(peak).toBeCloseTo(TRAVEL.overlayMax);
  });

  it('rises and falls once: a single flash', () => {
    let turns = 0;
    let dir = 0;
    let prev = 0;
    for (let t = 0; t <= plan.totalMs + 20; t += 5) {
      const o = at(t).overlay;
      const s = Math.sign(o - prev);
      if (s !== 0 && s !== dir) {
        if (dir !== 0) turns++;
        dir = s;
      }
      prev = o;
    }
    expect(turns).toBe(1);
  });

  it('holds under full light with the camera 5 m before the destination, and swaps the scroll', () => {
    expect(at(700)).toMatchObject({ d: 35, overlay: TRAVEL.overlayMax, exposure: TRAVEL.exposurePeak, swap: true });
  });

  it('counts the years up to the destination by the end of the hold', () => {
    expect(at(0).yearT).toBe(0);
    expect(at(425).yearT).toBeCloseTo(0.5);
    expect(at(850).yearT).toBe(1);
  });

  it('walks forward into the destination as the light clears', () => {
    expect(at(850).d).toBeCloseTo(35);
    expect(at(1550).overlay).toBeCloseTo(0);
    expect(at(1550).exposure).toBeCloseTo(1);
    expect(at(2249).d).toBeCloseTo(40, 3);
    let last = 0;
    for (let t = 850; t < 2250; t += 10) {
      const d = at(t).d ?? 0;
      expect(d).toBeGreaterThanOrEqual(last);
      last = d;
    }
  });

  it('ends at rest, handing the camera back to the spring', () => {
    expect(at(2250)).toEqual({ d: null, overlay: 0, exposure: 1, yearT: 1, swap: true, done: true });
  });

  it('never flies the camera backwards on a backward jump', () => {
    const back = planTravel(40, 2, FREE);
    expect(travelFrame(back, 300).d).toBe(40);
    expect(travelFrame(back, 1000).d).toBeGreaterThan(-3);
    expect(travelFrame(back, 2000).d ?? 0).toBeGreaterThan(travelFrame(back, 1000).d ?? 0);
  });
});

describe('travelFrame: other modes', () => {
  it('lets the spring glide', () => {
    const plan = planTravel(2, 10, FREE);
    expect(travelFrame(plan, 100)).toMatchObject({ d: null, overlay: 0, swap: true, done: false });
    expect(travelFrame(plan, plan.totalMs).done).toBe(true);
  });

  it('cross-fades in 200 ms, swaps, and fades out in 200 ms', () => {
    const plan = planTravel(2, 40, { ...FREE, reduced: true });
    expect(travelFrame(plan, 100)).toMatchObject({ d: null, swap: false, yearT: 0 });
    expect(travelFrame(plan, 100).overlay).toBeCloseTo(0.425);
    expect(travelFrame(plan, 200)).toMatchObject({ d: 40, swap: true, yearT: 1 });
    expect(travelFrame(plan, 200).overlay).toBeCloseTo(0.85);
    expect(travelFrame(plan, 300).overlay).toBeCloseTo(0.425);
    expect(travelFrame(plan, 400).done).toBe(true);
  });

  it('treats negative times as the start', () => {
    expect(travelFrame(planTravel(2, 40, FREE), -50).overlay).toBe(0);
  });
});

describe('skipFrame', () => {
  it('releases the camera and clears the light from where it was in 200 ms', () => {
    const from = { d: 30, overlay: 0.8, exposure: 2, yearT: 0.5, swap: true, done: false };
    expect(skipFrame(from, 0)).toMatchObject({ d: null, overlay: 0.8, exposure: 2, yearT: 1 });
    expect(skipFrame(from, 100)).toMatchObject({ overlay: 0.4, exposure: 1.5 });
    expect(skipFrame(from, 200).done).toBe(true);
  });
});
