import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { dimColor, litFactor, NIGHT } from './dim';

describe('dimColor', () => {
  it('keeps the colour at dusk and reaches night at full darkness', () => {
    const base = new THREE.Color('#DCECF2');
    expect(dimColor(new THREE.Color(), base, 0).getHex()).toBe(base.getHex());
    expect(dimColor(new THREE.Color(), base, 1).getHex()).toBe(NIGHT.getHex());
  });

  it('dims in linear light, so the screen looks `dark` darker', () => {
    expect(litFactor(0.5)).toBeCloseTo(Math.pow(0.5, 2.2));
    expect(litFactor(-1)).toBe(1);
    expect(litFactor(2)).toBe(0);
    const white = dimColor(new THREE.Color(), new THREE.Color('#FFFFFF'), 0.5);
    expect(white.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).l).toBeGreaterThan(0.45);
  });
});
