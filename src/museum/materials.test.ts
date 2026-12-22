import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SCENE } from '@/lib/scene/config';
import { asMemory, FLOOR_CLIP, glowing, GOLD_LEAF, gold, ice, itemMaterial, lookUniforms, marble, MEMORY_FRAGMENT } from './materials';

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
    expect(m.color.getHexString()).toBe('e9e4d8');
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
  it('is real metal gold leaf, coloured by what it reflects, with no paint-like glow', () => {
    const m = gold();
    expect(m.color.getHexString()).toBe(GOLD_LEAF.slice(1).toLowerCase());
    expect(m.metalness).toBe(1);
    expect(m.emissive.getHex()).toBe(0);
    expect(m.transparent).toBe(false);
    expect(gold(0.5).transparent).toBe(true);
    expect(m.clippingPlanes).toBe(FLOOR_CLIP);
  });
});

describe('ice', () => {
  it('is clear glass that catches the environment, translucent at 45 % by default', () => {
    const m = ice();
    expect(m).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(m.transparent).toBe(true);
    expect(m.opacity).toBeCloseTo(0.45);
    expect(m.depthWrite).toBe(false);
    expect(ice(0.5).opacity).toBeCloseTo(0.5);
  });
});

describe('itemMaterial', () => {
  it('shares one material per role, and one memory variant for the future works', () => {
    expect(itemMaterial('gold')).toBe(itemMaterial('gold'));
    expect(itemMaterial('gold', true)).not.toBe(itemMaterial('gold'));
    expect(itemMaterial('porcelain', true).userData.memory).toBe(true);
    expect(itemMaterial('glow', true).userData.memory).toBeUndefined();
    for (const role of ['porcelain', 'gold', 'ice', 'lacquer', 'glow'] as const) {
      expect(itemMaterial(role).clippingPlanes).toBe(FLOOR_CLIP);
    }
  });

  it('patches the memory look into the lit shader, clipped to the item', () => {
    const m = asMemory(new THREE.MeshStandardMaterial());
    const shader = {
      uniforms: {} as Record<string, unknown>,
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    m.onBeforeCompile(shader as never, {} as never);
    expect(shader.uniforms.uTime).toBe(lookUniforms.uTime);
    expect(shader.vertexShader).toContain('vMemY = position.y');
    expect(shader.fragmentShader).toContain(MEMORY_FRAGMENT);
    expect(m.customProgramCacheKey()).toBe('memory');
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
