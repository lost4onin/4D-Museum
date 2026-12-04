import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SCENE } from '@/lib/scene/config';
import { FLOOR_CLIP, glowing, gold, ice, marble } from './materials';

describe('FLOOR_CLIP', () => {
  it('keeps what is above the quartz and cuts what is below it', () => {
    expect(FLOOR_CLIP).toHaveLength(1);
    const [plane] = FLOOR_CLIP;
    expect(plane.distanceToPoint(new THREE.Vector3(0, SCENE.floorY, 0))).toBeCloseTo(0);
    expect(plane.distanceToPoint(new THREE.Vector3(0, 0, 0))).toBeGreaterThan(0);
    expect(plane.distanceToPoint(new THREE.Vector3(0, SCENE.floorY - 1, 0))).toBeLessThan(0);
  });
});

describe('marble', () => {
  it('is opaque white marble cut at the floor', () => {
    const m = marble();
    expect(m).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(m.color.getHexString()).toBe('eeece7');
    expect(m.transparent).toBe(false);
    expect(m.opacity).toBe(1);
    expect(m.clippingPlanes).toBe(FLOOR_CLIP);
  });

  it('turns translucent below full opacity', () => {
    const m = marble(0.8);
    expect(m.transparent).toBe(true);
    expect(m.opacity).toBeCloseTo(0.8);
  });
});

describe('gold', () => {
  it('glows warm in the scene gold', () => {
    const m = gold();
    expect(m.color.getHexString()).toBe(SCENE.gold.slice(1).toLowerCase());
    expect(m.emissive.getHexString()).toBe('6b3f00');
    expect(m.transparent).toBe(false);
    expect(gold(0.5).transparent).toBe(true);
    expect(m.clippingPlanes).toBe(FLOOR_CLIP);
  });
});

describe('ice', () => {
  it('is faceted translucent ice at 85 % by default', () => {
    const m = ice();
    expect(m.flatShading).toBe(true);
    expect(m.transparent).toBe(true);
    expect(m.opacity).toBeCloseTo(0.85);
    expect(ice(0.5).opacity).toBeCloseTo(0.5);
  });
});

describe('glowing', () => {
  it('ignores the lights and the tone mapping, in the given colour', () => {
    const m = glowing('#9ED8EE');
    expect(m).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(m.color.getHexString()).toBe('9ed8ee');
    expect(m.toneMapped).toBe(false);
    expect(m.opacity).toBe(1);
    expect(glowing('#FFFFFF', 0.35).opacity).toBeCloseTo(0.35);
    expect(m.clippingPlanes).toBe(FLOOR_CLIP);
  });
});
