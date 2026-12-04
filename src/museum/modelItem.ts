import * as THREE from 'three';
import { MUSEUM_MILESTONES } from '@/models';
import { FLOOR_CLIP } from './materials';

/**
 * The procedural milestone models (`src/models/`) as museum items: each fits ~2 × 2 × 2 units with its base at
 * y = 0, so it is scaled down to the size of the other items. Its shared materials are cloned per item, so they can
 * be cut at the floor while the column rises, and faded for the "souvenirs du futur".
 */
export const MODEL_SCALE = 0.62;
/** Tallest model (~1.9 units) once scaled: where the label goes. */
export const MODEL_TOP = 1.2;

const FACTORIES = new Map<string, () => THREE.Group>(MUSEUM_MILESTONES.map((m) => [m.id, m.createModel]));

export function hasModel(id: string | undefined): id is string {
  return id !== undefined && FACTORIES.has(id);
}

function adapt(material: THREE.Material, opacity: number): THREE.Material {
  const copy = material.clone();
  copy.clippingPlanes = FLOOR_CLIP;
  if (opacity < 1) {
    copy.transparent = true;
    copy.opacity = material.opacity * opacity;
  }
  return copy;
}

/** A fresh, scaled copy of the model `id`, ready to add to the scene. */
export function buildModel(id: string, opacity = 1): THREE.Group {
  const create = FACTORIES.get(id);
  if (!create) throw new Error(`Unknown model: ${id}`);
  const root = create();
  const copies = new Map<THREE.Material, THREE.Material>();
  const copyOf = (m: THREE.Material) => {
    let c = copies.get(m);
    if (!c) {
      c = adapt(m, opacity);
      copies.set(m, c);
    }
    return c;
  };
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = Array.isArray(o.material) ? o.material.map(copyOf) : copyOf(o.material);
  });
  const item = new THREE.Group();
  item.name = `model:${id}`;
  item.scale.setScalar(MODEL_SCALE);
  item.add(root);
  return item;
}

/** Frees the GPU buffers of an item made by buildModel. */
export function disposeModel(item: THREE.Object3D) {
  item.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
  });
}
