import { describe, expect, it } from 'vitest';
import { SCENE } from './config';

describe('SCENE', () => {
  it('puts the eye 1.8 m above the floor', () => {
    expect(SCENE.eyeHeight).toBeCloseTo(1.8);
    expect(SCENE.floorY).toBeCloseTo(-1.8);
  });
});
