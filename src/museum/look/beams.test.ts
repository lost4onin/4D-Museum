import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { beamGeometry, beamMaterial } from './beams';

describe('beamGeometry', () => {
  it('lays one coloured quad per beam, as wide as asked', () => {
    const g = beamGeometry([
      { from: [0, 0, 0], to: [1, 0, 0], color: '#FFFFFF', width: 0.1 },
      { from: [0, 0, 0], to: [0, 2, 0], color: '#9ED8EE', width: 0.2 },
    ]);
    expect(g.getAttribute('position').count).toBe(12);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(2);
    expect(g.boundingBox!.min.y).toBeCloseTo(-0.15);
    const c = g.getAttribute('color');
    expect(c.getX(6)).toBeCloseTo(new THREE.Color('#9ED8EE').r);
  });
});

describe('beamMaterial', () => {
  it('adds light without hiding what is behind, outside tone mapping', () => {
    const m = beamMaterial(0.5);
    expect(m.blending).toBe(THREE.AdditiveBlending);
    expect(m.depthWrite).toBe(false);
    expect(m.toneMapped).toBe(false);
    expect(m.uniforms.uLevel.value).toBe(0.5);
  });
});
