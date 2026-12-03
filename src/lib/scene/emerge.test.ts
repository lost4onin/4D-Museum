import { describe, expect, it } from 'vitest';
import { emerge, emergeFor, fogOpacity, labelShown, labelVisible, sinkOffset } from './emerge';

describe('emerge', () => {
  it('is fully up within 13 m and gone beyond 30 m', () => {
    expect(emerge(0)).toBe(1);
    expect(emerge(13)).toBe(1);
    expect(emerge(21.5)).toBeCloseTo(0.5);
    expect(emerge(30)).toBe(0);
    expect(emerge(45)).toBe(0);
  });

  it('sinks back by the same curve once passed', () => {
    expect(emerge(-20)).toBeCloseTo(emerge(20));
    expect(emerge(-5)).toBe(1);
  });

  it('keeps every column up with reduced motion', () => {
    expect(emergeFor(40, true)).toBe(1);
    expect(emergeFor(21.5, false)).toBeCloseTo(0.5);
  });
});

describe('sinkOffset', () => {
  it('drops a column 2.75 m below the floor when fully sunk', () => {
    expect(sinkOffset(1)).toBe(0);
    expect(sinkOffset(0)).toBeCloseTo(-2.75);
  });
});

describe('labelVisible', () => {
  it('shows labels only when the column is fully up', () => {
    expect(labelVisible(0.97)).toBe(true);
    expect(labelVisible(0.96)).toBe(false);
  });
});

describe('fogOpacity', () => {
  it('is opaque under 15 m, invisible past 42 m, linear between', () => {
    expect(fogOpacity(10)).toBe(1);
    expect(fogOpacity(28.5)).toBeCloseTo(0.5);
    expect(fogOpacity(50)).toBe(0);
  });
});

describe('labelShown', () => {
  it('needs the column fully up and the item ahead of the camera', () => {
    expect(labelShown(5, 1)).toBe(true);
    expect(labelShown(5, 0.5)).toBe(false);
  });

  it('hides labels of exhibits already passed', () => {
    expect(labelShown(-4.8, 1)).toBe(false);
    expect(labelShown(0.4, 1)).toBe(false);
  });
});
