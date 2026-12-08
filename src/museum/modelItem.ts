import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MUSEUM_MILESTONES } from '@/models';
import { roleOf, ROLES, type Role } from './look/roles';
import { itemMaterial } from './materials';

/**
 * The procedural milestone models (`src/models/`) as museum items: each fits ~2 × 2 × 2 units with its base at
 * y = 0, so it is scaled down to the size of the other items. Its parts are merged by role (porcelain, gold leaf, ice
 * glass, navy lacquer, glow) onto the scene's shared materials: at most a few draw calls per item.
 */
export const MODEL_SCALE = 0.62;
/** Tallest model (~1.9 units) once scaled: where the label goes. */
export const MODEL_TOP = 1.2;

const FACTORIES = new Map<string, () => THREE.Group>(MUSEUM_MILESTONES.map((m) => [m.id, m.createModel]));

export function hasModel(id: string | undefined): id is string {
  return id !== undefined && FACTORIES.has(id);
}

const scratch = new THREE.Color();

/** One part, moved into the model's space, reduced to what every part has (position, normal, and colour for glows). */
function bakePart(mesh: THREE.Mesh, material: THREE.Material, role: Role): THREE.BufferGeometry {
  const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', source.getAttribute('position'));
  if (source.getAttribute('normal')) g.setAttribute('normal', source.getAttribute('normal'));
  else g.computeVertexNormals();
  g.applyMatrix4(mesh.matrixWorld);
  if (mesh.matrixWorld.determinant() < 0) flipWinding(g);
  const own = source.getAttribute('color');
  if (role === 'glow' && own) {
    g.setAttribute('color', own);
  } else if (role === 'glow') {
    const count = g.getAttribute('position').count;
    const c = (material as THREE.MeshBasicMaterial).color ?? scratch.set('#FFFFFF');
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  source.dispose();
  return g;
}

/** A mirrored part turns its triangles inside out: swap two corners of each so they face outward again. */
function flipWinding(g: THREE.BufferGeometry) {
  for (const name of ['position', 'normal']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!a) continue;
    for (let i = 0; i < a.count; i += 3) {
      const x = a.getX(i + 1), y = a.getY(i + 1), z = a.getZ(i + 1);
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, x, y, z);
    }
  }
}

/** Every mesh of `root`, merged into one mesh per role. */
export function mergeByRole(root: THREE.Object3D, future = false): THREE.Mesh[] {
  root.updateMatrixWorld(true);
  const buckets = new Map<Role, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    const material = Array.isArray(o.material) ? o.material[0] : o.material;
    const role = roleOf(material);
    const list = buckets.get(role) ?? [];
    list.push(bakePart(o, material, role));
    buckets.set(role, list);
  });
  const out: THREE.Mesh[] = [];
  for (const role of ROLES) {
    const parts = buckets.get(role);
    if (!parts?.length) continue;
    const merged = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, itemMaterial(role, future));
    mesh.name = `part:${role}`;
    if (role === 'ice') mesh.renderOrder = 2;
    out.push(mesh);
  }
  return out;
}

/** A fresh, scaled copy of the model `id`, ready to add to the scene; below full opacity it is a "souvenir du futur". */
export function buildModel(id: string, opacity = 1): THREE.Group {
  const create = FACTORIES.get(id);
  if (!create) throw new Error(`Unknown model: ${id}`);
  const root = create();
  const item = new THREE.Group();
  item.name = `model:${id}`;
  item.scale.setScalar(MODEL_SCALE);
  for (const mesh of mergeByRole(root, opacity < 1)) item.add(mesh);
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
  return item;
}

/** Frees the GPU buffers of an item made by buildModel; the shared materials stay for the other items. */
export function disposeModel(item: THREE.Object3D) {
  item.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (!m.userData.shared) m.dispose();
  });
}
