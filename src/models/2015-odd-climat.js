/**
 * 2015 — Accord de Paris & Objectifs de Développement Durable
 *
 * Terre low-poly (océans bleus, continents verts, coloration par face) posée
 * sur un socle circulaire discret. Plantées sur l'hémisphère supérieur :
 * 2 mini éoliennes blanches à 3 pales fixes et 2 panneaux solaires inclinés
 * bleu foncé avec un fin quadrillage. Les faces sous chaque installation sont
 * forcées en vert : rien n'est planté dans l'océan.
 *
 * Contrat : createModel() → THREE.Group, statique, 1,27 × 1,66 × 1,27 unités
 * (mesuré), centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (mesuré dans viewer.html) :
 *   globe (icosaèdre, détail 2)                         180
 *   socle (cylindre 16 segments)                         64
 *   2 éoliennes × (mât 20 + nacelle 12 + moyeu 20
 *                  + 3 pales 36)                        176
 *   2 panneaux × (pied 20 + panneau 12
 *                 + 5 lignes de quadrillage 60)         184
 *   TOTAL                                               604  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  socle: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7, flatShading: true }),
  globe: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true }),
  white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, flatShading: true }),
  post: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.3, roughness: 0.5, flatShading: true }),
  panel: new THREE.MeshStandardMaterial({ color: 0x1e3a8a, emissive: 0x0b1a4a, emissiveIntensity: 0.3, metalness: 0.4, roughness: 0.3, flatShading: true }),
  grid: new THREE.MeshStandardMaterial({ color: 0xbfdbfe, metalness: 0.5, roughness: 0.3, flatShading: true }),
};

// --- Dimensions
const SOCLE_H = 0.1;
const GLOBE_R = 0.65;
const GLOBE_SINK = 0.06;                        // le globe s'enfonce légèrement dans le socle
const GLOBE_Y = SOCLE_H + GLOBE_R - GLOBE_SINK; // centre du globe
const MAST_H = 0.36;                            // hauteur des mâts d'éolienne
const BLADE_L = 0.17;

// Installations : angle polaire (depuis le pôle Nord) et azimut (0° = face à +Z), en degrés
const ANCHORS = [
  { type: 'turbine', polar: 30, azimuth: -35 },
  { type: 'turbine', polar: 42, azimuth: 150 },
  { type: 'panel', polar: 38, azimuth: 40 },
  { type: 'panel', polar: 48, azimuth: -130 },
];

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function anchorDirection({ polar, azimuth }) {
  const p = THREE.MathUtils.degToRad(polar);
  const az = THREE.MathUtils.degToRad(azimuth);
  return new THREE.Vector3(Math.sin(p) * Math.sin(az), Math.cos(p), Math.sin(p) * Math.cos(az));
}

/** Icosaèdre détail 2, une couleur par face : continents selon un motif déterministe. */
function createGlobeGeometry(dirs) {
  const geo = new THREE.IcosahedronGeometry(GLOBE_R, 2); // non indexée : 3 sommets par face
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const ocean = new THREE.Color(0x2563eb);
  const land = new THREE.Color(0x22a05a);
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();
  const minDot = Math.cos(THREE.MathUtils.degToRad(14)); // zone forcée en terre sous chaque installation

  for (let i = 0; i < pos.count; i += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, i + k));
    c.normalize();
    const n = Math.sin(c.x * 4.1 + 1.3) * Math.cos(c.y * 3.7) + Math.sin(c.z * 5.3 + 0.4) * 0.6;
    const isLand = n > 0.3 || dirs.some((d) => d.dot(c) > minDot);
    const col = isLand ? land : ocean;
    for (let k = 0; k < 3; k++) col.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Géométries partagées par les deux éoliennes et les deux panneaux d'un même modèle. */
function createSharedGeometries() {
  return {
    mast: new THREE.CylinderGeometry(0.014, 0.022, MAST_H, 5),
    nacelle: new THREE.BoxGeometry(0.05, 0.05, 0.1),
    hub: new THREE.IcosahedronGeometry(0.022, 0),
    blade: new THREE.BoxGeometry(0.032, BLADE_L, 0.008).translate(0, BLADE_L / 2, 0), // pivot au moyeu
    post: new THREE.CylinderGeometry(0.012, 0.016, 0.12, 5),
    panel: new THREE.BoxGeometry(0.32, 0.014, 0.22),
    gridX: new THREE.BoxGeometry(0.32, 0.004, 0.008),
    gridZ: new THREE.BoxGeometry(0.008, 0.004, 0.22),
  };
}

/** Éolienne dans son repère local (Y = verticale locale, pales face à +Z). */
function createTurbine(g) {
  const t = new THREE.Group();

  const mast = mesh(g.mast, MAT.white);
  mast.position.y = MAST_H / 2;
  t.add(mast);

  const nacelle = mesh(g.nacelle, MAT.white);
  nacelle.position.set(0, MAST_H + 0.02, 0.01);
  t.add(nacelle);

  const hub = mesh(g.hub, MAT.white);
  hub.position.set(0, MAST_H + 0.02, 0.07);
  t.add(hub);

  for (let k = 0; k < 3; k++) {
    const blade = mesh(g.blade, MAT.white);
    blade.position.set(0, MAST_H + 0.02, 0.075);
    blade.rotation.z = 0.35 + (k * Math.PI * 2) / 3; // 3 pales fixes à 120°
    t.add(blade);
  }
  return t;
}

/** Panneau solaire dans son repère local : pied + panneau incliné vers +Z + quadrillage. */
function createPanel(g) {
  const p = new THREE.Group();

  const post = mesh(g.post, MAT.post);
  post.position.y = 0.06;
  p.add(post);

  const tilt = new THREE.Group();
  tilt.position.y = 0.12;
  tilt.rotation.x = 0.5; // face orientée vers le haut et vers l'avant
  p.add(tilt);

  tilt.add(mesh(g.panel, MAT.panel));

  for (const z of [-0.037, 0.037]) {
    const line = mesh(g.gridX, MAT.grid, false);
    line.position.set(0, 0.009, z);
    tilt.add(line);
  }
  for (const x of [-0.08, 0, 0.08]) {
    const line = mesh(g.gridZ, MAT.grid, false);
    line.position.set(x, 0.009, 0);
    tilt.add(line);
  }
  return p;
}

export function createModel() {
  const group = new THREE.Group();
  const dirs = ANCHORS.map(anchorDirection);

  // --- Socle discret (base exactement à y = 0)
  const socle = mesh(new THREE.CylinderGeometry(0.42, 0.5, SOCLE_H, 16), MAT.socle);
  socle.position.y = SOCLE_H / 2;
  group.add(socle);

  // --- Globe
  const globe = mesh(createGlobeGeometry(dirs), MAT.globe);
  globe.position.y = GLOBE_Y;
  group.add(globe);

  // --- Installations plantées sur l'hémisphère supérieur
  const g = createSharedGeometries();
  const globeCenter = new THREE.Vector3(0, GLOBE_Y, 0);
  const UP = new THREE.Vector3(0, 1, 0);

  ANCHORS.forEach((anchor, i) => {
    const obj = anchor.type === 'turbine' ? createTurbine(g) : createPanel(g);
    // Légèrement enfoncé : les faces planes de l'icosaèdre sont un peu sous la sphère idéale
    obj.position.copy(globeCenter).addScaledVector(dirs[i], GLOBE_R - 0.03);
    obj.quaternion.setFromUnitVectors(UP, dirs[i]); // verticale locale = normale du globe
    group.add(obj);
  });

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
