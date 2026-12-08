import { describe, expect, it } from 'vitest';
import { detectDevice, dprFor, qualityFor } from './quality';

describe('qualityFor', () => {
  it('gives a desktop up to DPR 2, the beam and real glass', () => {
    const q = qualityFor({ coarsePointer: false, width: 1440, height: 900 });
    expect(q).toMatchObject({ tier: 'desktop', dprMax: 2, beam: true, transmission: true });
  });

  it('drops touch screens, small viewports and weak GPUs to the mobile tier', () => {
    for (const d of [
      { coarsePointer: true, width: 1440, height: 900 },
      { coarsePointer: false, width: 390, height: 844 },
      { coarsePointer: false, width: 1440, height: 900, weakGpu: true },
    ]) {
      expect(qualityFor(d)).toMatchObject({ tier: 'mobile', dprMax: 1.5, beam: false, transmission: false, maxLabels: 2 });
    }
  });
});

describe('detectDevice', () => {
  it('reads the pointer and the viewport, and assumes a desktop on the server', () => {
    expect(detectDevice(null)).toEqual({ coarsePointer: false, width: 1440, height: 900 });
    const win = { matchMedia: () => ({ matches: true }), innerWidth: 390, innerHeight: 844 } as unknown as Window;
    expect(detectDevice(win)).toEqual({ coarsePointer: true, width: 390, height: 844 });
  });
});

describe('dprFor', () => {
  it('scales between 1 and the cap in quarter steps', () => {
    expect(dprFor(1, 2)).toBe(2);
    expect(dprFor(0, 2)).toBe(1);
    expect(dprFor(0.5, 2)).toBe(1.5);
    expect(dprFor(0.4, 1.5)).toBe(1.25);
    expect(dprFor(-3, 2)).toBe(1);
  });
});
