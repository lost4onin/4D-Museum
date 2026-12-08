import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { duskEnvironmentScene } from './environment';

describe('duskEnvironmentScene', () => {
  it('surrounds the museum with a dome, a warm low sun ahead and a soft-box overhead', () => {
    const scene = duskEnvironmentScene();
    const dome = scene.getObjectByName('env-dome') as THREE.Mesh;
    expect((dome.material as THREE.Material).side).toBe(THREE.BackSide);
    const sun = scene.getObjectByName('env-sun') as THREE.Mesh;
    expect(sun.position.z).toBeLessThan(0);
    expect(sun.position.y).toBeLessThan(10);
    expect((sun.material as THREE.MeshBasicMaterial).color.r).toBeGreaterThan(1);
    expect(scene.getObjectByName('env-softbox')!.position.y).toBeGreaterThan(30);
  });
});
