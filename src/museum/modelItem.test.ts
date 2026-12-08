import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { MUSEUM_MILESTONES } from '@/models';
import { FLOOR_CLIP } from './materials';
import { MODEL_SCALE, buildModel, disposeModel, hasModel } from './modelItem';

const meshes = (o: THREE.Object3D) => {
  const found: THREE.Mesh[] = [];
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) found.push(c);
  });
  return found;
};
const materials = (o: THREE.Object3D) => meshes(o).flatMap((m) => (Array.isArray(m.material) ? m.material : [m.material]));

function triangles(o: THREE.Object3D) {
  return meshes(o).reduce((n, m) => {
    const g = m.geometry;
    return n + (g.index ? g.index.count : g.attributes.position.count) / 3;
  }, 0);
}

describe('hasModel', () => {
  it('knows every milestone and nothing else', () => {
    for (const m of MUSEUM_MILESTONES) expect(hasModel(m.id)).toBe(true);
    expect(hasModel('detecteur-de-verite')).toBe(false);
    expect(hasModel(undefined)).toBe(false);
  });
});

describe('buildModel', () => {
  it.each(MUSEUM_MILESTONES.map((m) => [m.id]))('builds %s within the museum budget', (id) => {
    const item = buildModel(id);
    expect(item.name).toBe(`model:${id}`);
    expect(item.scale.x).toBe(MODEL_SCALE);
    expect(meshes(item).length).toBeGreaterThan(0);
    expect(triangles(item)).toBeLessThan(1500);
    const box = new THREE.Box3().setFromObject(item);
    expect(box.min.y).toBeGreaterThan(-0.05);
    expect(box.max.y).toBeLessThan(1.4);
    for (const m of materials(item)) expect(m.clippingPlanes).toBe(FLOOR_CLIP);
  });

  it('merges the parts by role onto the shared materials, the same for every item', () => {
    const [a, b] = MUSEUM_MILESTONES.map((m) => materials(buildModel(m.id)));
    for (const m of a) expect(m.userData.shared).toBe(true);
    const gold = (list: THREE.Material[]) => list.find((m) => m.userData.role === 'gold');
    expect(gold(a)).toBeDefined();
    expect(gold(a)).toBe(gold(b));
  });

  it('turns the future items into ice memories, opaque and crisp', () => {
    const future = MUSEUM_MILESTONES.find((m) => m.year > 2026)!;
    for (const m of materials(buildModel(future.id, 0.8))) {
      if (m.userData.role === 'glow') continue;
      expect(m.userData.memory).toBe(true);
    }
  });

  it('refuses an unknown id', () => {
    expect(() => buildModel('nope')).toThrow('Unknown model: nope');
  });
});

describe('disposeModel', () => {
  it('frees the geometries and keeps the shared materials', () => {
    const item = buildModel(MUSEUM_MILESTONES[0].id);
    const mesh = meshes(item)[0];
    const geometry = vi.spyOn(mesh.geometry, 'dispose');
    const material = vi.spyOn(materials(item)[0], 'dispose');
    const own = new THREE.MeshBasicMaterial();
    const ownDispose = vi.spyOn(own, 'dispose');
    item.add(new THREE.Mesh(new THREE.BufferGeometry(), own));
    disposeModel(item);
    expect(geometry).toHaveBeenCalled();
    expect(material).not.toHaveBeenCalled();
    expect(ownDispose).toHaveBeenCalled();
  });
});
