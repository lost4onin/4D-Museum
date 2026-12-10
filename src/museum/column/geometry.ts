import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SCENE } from '@/lib/scene/config';
import {
  IONIC,
  atticBaseProfile,
  bakedAO,
  echinusProfile,
  echinusRadiusAt,
  fluteDepthAt,
  fluteFade,
  fluteProfile,
  fluteSamples,
  inScotia,
  pulvinusProfile,
  shaftRadius,
  volutePoints,
} from '@/lib/scene/ionic';

const C = SCENE.column;
const V2 = (p: readonly [number, number]) => new THREE.Vector2(p[0], p[1]);

/** Rings up the shaft: dense near both ends, where the flutes round off and the shaft flares. */
function shaftRings(): number[] {
  const h = IONIC.shaftTo - IONIC.shaftFrom;
  const ends = [0, 0.008, 0.016, 0.026, 0.038, 0.052, 0.07, 0.1];
  const mid: number[] = [];
  for (let y = 0.2; y < h - 0.15; y += 0.12) mid.push(y);
  const rel = [...ends, ...mid, ...ends.map((e) => h - e).reverse()];
  return rel.map((r) => IONIC.shaftFrom + r);
}

/**
 * The fluted shaft: 24 flutes with fillets, entasis and apophyges. Each fillet edge is a pair of vertices (one normal
 * for the fillet, one for the flute wall), so the edges stay crisp. `ao` darkens the hollows of the flutes.
 */
export function fluteShaft(inner = 8): THREE.BufferGeometry {
  const samples = fluteSamples(inner);
  // One period: [edgeA, ...inner, edgeB] on the flute, then the fillet from edgeB to the next edgeA.
  const perPeriod = samples.length + 2;
  const ring = C.flutes * perPeriod;
  const rings = shaftRings();
  const pos: number[] = [];
  const nor: number[] = [];
  const ao: number[] = [];
  const index: number[] = [];
  const period = (2 * Math.PI) / C.flutes;

  rings.forEach((y, ri) => {
    const core = shaftRadius(y);
    const depth = fluteDepthAt(core) * fluteFade(y);
    const dy = 0.004;
    const slope = (shaftRadius(y + dy) - shaftRadius(y - dy)) / (2 * dy);
    const point = (phi: number, d: number) => [Math.cos(phi) * (core - d), Math.sin(phi) * (core - d)] as const;
    for (let f = 0; f < C.flutes; f++) {
      const base = f * period;
      const flute = samples.map((s) => {
        const phi = base + s * period;
        const d = depth * fluteProfile(s);
        return { phi, d, p: point(phi, d) };
      });
      // Normals of the flute: perpendicular to the section's tangent, within the flute only.
      flute.forEach((v, i) => {
        const a = flute[Math.max(0, i - 1)].p;
        const b = flute[Math.min(flute.length - 1, i + 1)].p;
        const tx = b[0] - a[0];
        const tz = b[1] - a[1];
        let nx = tz;
        let nz = -tx;
        const len = Math.hypot(nx, nz) || 1;
        nx /= len;
        nz /= len;
        if (nx * Math.cos(v.phi) + nz * Math.sin(v.phi) < 0) {
          nx = -nx;
          nz = -nz;
        }
        const n = new THREE.Vector3(nx, -slope, nz).normalize();
        pos.push(v.p[0], y, v.p[1]);
        nor.push(n.x, n.y, n.z);
        ao.push(bakedAO(y, n.y, 1 - 0.38 * (depth > 0 ? v.d / depth : 0)));
      });
      // The fillet: the flute's last edge again, and the next flute's first edge, with radial normals.
      const edges = [base + samples[samples.length - 1] * period, base + period + samples[0] * period];
      for (const phi of edges) {
        const n = new THREE.Vector3(Math.cos(phi), -slope, Math.sin(phi)).normalize();
        pos.push(Math.cos(phi) * core, y, Math.sin(phi) * core);
        nor.push(n.x, n.y, n.z);
        ao.push(bakedAO(y, n.y));
      }
    }
    if (ri === 0) return;
    const a0 = (ri - 1) * ring;
    const b0 = ri * ring;
    for (let i = 0; i < ring; i++) {
      // Skip the zero-width quad between a flute's edge and its fillet copy.
      const local = i % perPeriod;
      if (local === samples.length - 1) continue;
      const j = (i + 1) % ring;
      index.push(a0 + i, b0 + i, a0 + j, a0 + j, b0 + i, b0 + j);
    }
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('ao', new THREE.Float32BufferAttribute(ao, 1));
  g.setIndex(index);
  return g;
}

/** A plain AO attribute from height and normal, times `local(x, y, z)`. */
function withAO(g: THREE.BufferGeometry, local: (x: number, y: number, z: number, ny: number) => number = () => 1) {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) ao[i] = bakedAO(p.getY(i), n.getY(i), local(p.getX(i), p.getY(i), p.getZ(i), n.getY(i)));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  g.deleteAttribute('uv');
  return g;
}

/** A square slab with a bevelled (moulded) edge, `half` m from its axis, from y0 to y0 + height. */
function bevelledSlab(half: number, height: number, y0: number, bevel: number) {
  const s = half - bevel;
  const shape = new THREE.Shape([V2([-s, -s]), V2([s, -s]), V2([s, s]), V2([-s, s])]);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0 + bevel, 0);
  return g;
}

function lathe(points: readonly (readonly [number, number])[], segments: number) {
  return new THREE.LatheGeometry(points.map(V2), segments);
}

/** Egg-and-dart round the echinus: 16 eggs, a dart between each pair. */
function eggAndDart() {
  const parts: THREE.BufferGeometry[] = [];
  const y = 1.895;
  const r = echinusRadiusAt(y) - 0.006;
  for (let i = 0; i < IONIC.eggs; i++) {
    const a = (i / IONIC.eggs) * Math.PI * 2;
    const egg = new THREE.SphereGeometry(1, 8, 6);
    egg.scale(0.012, 0.026, 0.019);
    egg.rotateY(-a);
    egg.translate(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push(egg);
    const b = a + Math.PI / IONIC.eggs;
    const dart = new THREE.ConeGeometry(0.006, 0.036, 4);
    dart.rotateX(Math.PI);
    dart.translate(Math.cos(b) * (r + 0.004), y - 0.004, Math.sin(b) * (r + 0.004));
    parts.push(dart);
  }
  return parts.map((g) => withAO(g, () => 0.92));
}

/** The canalis: the band between the two volutes, under the abacus. */
function canalis() {
  const { from, to, halfX, halfZ } = IONIC.canalis;
  const g = new THREE.BoxGeometry(2 * halfX, to - from, 2 * halfZ);
  g.translate(0, (from + to) / 2, 0);
  return withAO(g, (_x, y, _z, ny) => (ny < -0.5 ? 0.75 : 0.95 - 0.1 * (1 - (y - from) / (to - from))));
}

/** The two bolsters along z, ending in the volutes' faces. */
function pulvini() {
  const { x, y } = IONIC.volute;
  return [-1, 1].map((side) => {
    const g = lathe(pulvinusProfile(14), 40);
    g.rotateX(Math.PI / 2);
    g.translate(side * x, y, 0);
    // The faces between the spiral's turns are the channel: shaded, so the raised ribbon reads against them.
    const halfZ = IONIC.pulvinus.halfZ;
    return withAO(g, (_x, py, pz) =>
      Math.abs(pz) > halfZ - 1e-3 ? 0.62 : 0.9 + 0.1 * Math.min(1, Math.max(0, (py - 1.86) / 0.2)),
    );
  });
}

/** The raised spiral ribbons on both faces, with the canalis' upper border joining each pair of volutes. */
function voluteRibbons() {
  const { x, y, depth } = IONIC.volute;
  const { halfZ } = IONIC.pulvinus;
  const parts: THREE.BufferGeometry[] = [];
  for (const face of [-1, 1]) {
    for (const side of [-1, 1]) {
      const { outer, inner } = volutePoints(150, side < 0);
      const shape = new THREE.Shape([...outer.map(V2), ...[...inner].reverse().map(V2)]);
      const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
      if (face < 0) g.rotateY(Math.PI);
      g.translate(side * x, y, face * halfZ);
      parts.push(withAO(g));
    }
    const { r0, band } = IONIC.volute;
    const border = new THREE.BoxGeometry(2 * x, r0 * (1 - band), depth);
    border.translate(0, y + r0 * (1 + band) / 2, face * (halfZ + depth / 2));
    parts.push(withAO(border));
  }
  return parts;
}

/**
 * Every white-marble part, merged: plinth, attic base, shaft, echinus with egg-and-dart, capital, abacus.
 * `far` is the cheap version for columns more than ~20 m away: coarser flutes, no egg-and-dart.
 */
export function marbleGeometry(far = false): THREE.BufferGeometry {
  const parts = [
    withAO(bevelledSlab(C.plinth / 2, IONIC.plinthTop, 0, 0.02)),
    withAO(lathe(atticBaseProfile(12), 64), (_x, y) => (inScotia(y) ? 0.72 : 1)),
    fluteShaft(far ? 3 : 8),
    withAO(lathe(echinusProfile(far ? 5 : 10), far ? 32 : 48), () => 0.9),
    ...(far ? [] : eggAndDart()),
    canalis(),
    ...pulvini(),
    ...voluteRibbons(),
    withAO(bevelledSlab(C.abacus / 2, C.height - IONIC.abacusFrom, IONIC.abacusFrom, 0.022), (_x, _y, _z, ny) =>
      ny < -0.5 ? 0.8 : 1,
    ),
  ];
  const merged = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
  return finish(merged);
}

/** Gold leaf: the astragal ring at the necking, the four volute eyes, and the balteus bands round the bolsters. */
export function goldGeometry(): THREE.BufferGeometry {
  const { x, y, depth, rEye } = IONIC.volute;
  const parts: THREE.BufferGeometry[] = [];
  const astragal = new THREE.TorusGeometry(shaftRadius(IONIC.shaftTo) + 0.002, IONIC.astragal.tube, 10, 72);
  astragal.rotateX(Math.PI / 2);
  astragal.translate(0, IONIC.astragal.y, 0);
  parts.push(astragal);
  for (const side of [-1, 1]) {
    for (const face of [-1, 1]) {
      const eye = new THREE.CylinderGeometry(rEye * 1.15, rEye * 1.15, 0.008, 20);
      eye.rotateX(Math.PI / 2);
      eye.translate(side * x, y, face * (IONIC.pulvinus.halfZ + depth + 0.002));
      parts.push(eye);
    }
    const band = new THREE.TorusGeometry(IONIC.pulvinus.rWaist + 0.004, 0.011, 8, 40);
    band.translate(side * x, y, 0);
    parts.push(band);
  }
  return finish(mergeGeometries(parts.map((g) => withAO(g).toNonIndexed())));
}

/** Turns the AO attribute into vertex colours and frees what the shaders don't read. */
function finish(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const ao = g.attributes.ao;
  const color = new Float32Array(ao.count * 3);
  for (let i = 0; i < ao.count; i++) color.fill(ao.getX(i), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.deleteAttribute('ao');
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

let shared: { marble: THREE.BufferGeometry; marbleFar: THREE.BufferGeometry; gold: THREE.BufferGeometry } | null = null;

/** The column's geometries, built once and shared by every column (`marbleFar` is the cheaper marble of distant ones). */
export function columnGeometry() {
  shared ??= { marble: marbleGeometry(), marbleFar: marbleGeometry(true), gold: goldGeometry() };
  return shared;
}
