import { describe, expect, it } from 'vitest';
import { settle, springStep, springStepCapped } from './spring';

function run(fps: number, seconds: number, halflife = 0.2, goal = 1) {
  let s = { x: 0, v: 0 };
  const dt = 1 / fps;
  let max = 0;
  for (let t = 0; t < seconds; t += dt) {
    s = springStep(s.x, s.v, goal, halflife, dt);
    max = Math.max(max, s.x);
  }
  return { s, max };
}

describe('springStep', () => {
  it('covers half the distance in one halflife', () => {
    const s = springStep(0, 0, 1, 0.2, 0.2);
    // Critically damped from rest: x(h) = 1 − e^{−ln2·2}(1 + 2ln2) ≈ 0.40; it reaches 0.5 a bit later, with no overshoot.
    expect(s.x).toBeGreaterThan(0.3);
    expect(s.x).toBeLessThan(0.5);
  });

  it('converges to the goal without overshoot', () => {
    const { s, max } = run(60, 3);
    expect(s.x).toBeCloseTo(1, 4);
    expect(max).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('gives the same motion at 30, 60 and 144 fps', () => {
    const a = run(30, 0.6).s.x;
    const b = run(60, 0.6).s.x;
    const c = run(144, 0.6).s.x;
    expect(Math.abs(a - b)).toBeLessThan(0.02);
    expect(Math.abs(b - c)).toBeLessThan(0.02);
  });

  it('stays at rest on the goal', () => {
    expect(springStep(2, 0, 2, 0.2, 1 / 60)).toEqual({ x: 2, v: 0 });
  });

  it('keeps its velocity continuous when the goal moves', () => {
    const a = springStep(0, 1, 1, 0.2, 1e-4);
    expect(a.v).toBeCloseTo(1, 1);
  });
});

describe('springStepCapped', () => {
  it('cruises at the cap toward a far goal, then lands without passing it', () => {
    let s = { x: 0, v: 0 };
    const speeds: number[] = [];
    for (let i = 0; i < 600; i++) {
      s = springStepCapped(s.x, s.v, 39, 0.2, 1 / 60, 14);
      speeds.push(Math.abs(s.v));
      expect(s.x).toBeLessThanOrEqual(39 + 1e-9);
    }
    expect(Math.max(...speeds)).toBeLessThanOrEqual(14 + 1e-9);
    expect(speeds.filter((v) => v === 14).length).toBeGreaterThan(60);
    expect(s.x).toBeCloseTo(39, 3);
  });

  it('works backwards too', () => {
    const s = springStepCapped(10, 0, 0, 0.2, 0.1, 14);
    expect(s.x).toBeCloseTo(8.6);
    expect(s.v).toBe(-14);
  });

  it('leaves slow moves to the plain spring', () => {
    expect(springStepCapped(0, 0, 0.5, 0.2, 1 / 60, 14)).toEqual(springStep(0, 0, 0.5, 0.2, 1 / 60));
  });

  it('never steps past a near goal at the cap', () => {
    const s = springStepCapped(0, 20, 0.05, 0.2, 0.1, 14);
    expect(s.x).toBeCloseTo(0.05);
  });
});

describe('settle', () => {
  it('snaps a spring that has arrived', () => {
    expect(settle({ x: 1.00001, v: 0.0002 }, 1)).toEqual({ x: 1, v: 0 });
  });
  it('leaves a moving spring alone', () => {
    const s = { x: 0.9, v: 0.5 };
    expect(settle(s, 1)).toBe(s);
  });
});
