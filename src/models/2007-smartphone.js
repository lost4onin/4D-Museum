/**
 * 2007 — L'avènement du smartphone
 *
 * Monolithe noir aux coins arrondis, légèrement incliné vers l'arrière, posé sur
 * un socle. Écran émissif bleu nuit. Devant l'écran, en arc de cercle figé :
 * 4 icônes cubiques (vert, orange, cyan, violet) et un globe low-poly au sommet.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,6 × 1,84 × 1,6 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   socle (cylindre 16 segments)       64
 *   coque (extrusion arrondie)       ≈ 76
 *   écran (ShapeGeometry arrondie)   ≈ 22
 *   bouton home (cylindre 10 seg.)     40
 *   haut-parleur (box)                 12
 *   4 icônes (box)                     48
 *   globe (icosaèdre, détail 1)        80
 *   TOTAL (mesuré dans viewer.html)    330  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  body: new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.35, metalness: 0.3, flatShading: true }),
  screen: new THREE.MeshStandardMaterial({ color: 0x0b1026, emissive: 0x1e3a8a, emissiveIntensity: 1, roughness: 0.25 }),
  detail: new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.5, metalness: 0.2, flatShading: true }),
  plinth: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.8, flatShading: true }),
  green: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  orange: new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  cyan: new THREE.MeshStandardMaterial({ color: 0x06b6d4, emissive: 0x06b6d4, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  violet: new THREE.MeshStandardMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  globe: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, flatShading: true }),
};

// --- Dimensions
const PLINTH_H = 0.06;
const W = 0.8;      // largeur du téléphone
const H = 1.5;      // hauteur du téléphone
const D = 0.09;     // épaisseur du téléphone
const TILT = 0.18;  // inclinaison vers l'arrière (~10°)

/** Rectangle aux coins arrondis, centré en X, bord bas à y0. */
function roundedRect(w, h, r, y0 = 0) {
  const x0 = -w / 2, x1 = w / 2, y1 = y0 + h;
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0);
  s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r);
  s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/** Globe low-poly : océans bleus, continents verts (couleur par face, motif déterministe). */
function createGlobeGeometry(radius) {
  const geo = new THREE.IcosahedronGeometry(radius, 1); // non indexée : 3 sommets par face
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const ocean = new THREE.Color(0x2563eb);
  const land = new THREE.Color(0x16a34a);
  const c = new THREE.Vector3();
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, i + k));
    c.normalize();
    const n = Math.sin(c.x * 4.1 + 1.3) * Math.cos(c.y * 3.7) + Math.sin(c.z * 5.3 + 0.4) * 0.6;
    const col = n > 0.35 ? land : ocean;
    for (let k = 0; k < 3; k++) col.toArray(colors, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Socle (base exactement à y = 0)
  const plinth = mesh(new THREE.CylinderGeometry(0.75, 0.8, PLINTH_H, 16), MAT.plinth);
  plinth.position.y = PLINTH_H / 2;
  group.add(plinth);

  // --- Téléphone : repère local avec le bas de l'appareil à l'origine, puis incliné
  const phone = new THREE.Group();
  // Remonté de (D/2)·sin(TILT) pour que l'arête arrière basse touche exactement le socle
  phone.position.set(0, PLINTH_H + (D / 2) * Math.sin(TILT), 0.1);
  phone.rotation.x = -TILT; // haut vers -Z = incliné vers l'arrière
  group.add(phone);

  // Coque
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(W, H, 0.12), {
    depth: D,
    bevelEnabled: false,
    curveSegments: 4,
  });
  bodyGeo.translate(0, 0, -D / 2); // face avant à z = +D/2
  phone.add(mesh(bodyGeo, MAT.body));

  // Écran émissif
  const screen = mesh(new THREE.ShapeGeometry(roundedRect(0.68, 1.08, 0.04, 0.24), 2), MAT.screen, false);
  screen.position.z = D / 2 + 0.0015;
  phone.add(screen);

  // Bouton home (clin d'œil 2007)
  const home = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 10), MAT.detail, false);
  home.rotation.x = Math.PI / 2;
  home.position.set(0, 0.13, D / 2 + 0.002);
  phone.add(home);

  // Fente du haut-parleur
  const speaker = mesh(new THREE.BoxGeometry(0.16, 0.02, 0.01), MAT.detail, false);
  speaker.position.set(0, 1.41, D / 2 + 0.002);
  phone.add(speaker);

  // --- Icônes en arc de cercle figé, parallèle à l'écran, juste devant lui
  const ARC_Y = 0.9;   // centre de l'arc (repère du téléphone)
  const ARC_R = 0.7;
  const ARC_Z = 0.35;
  const toRad = THREE.MathUtils.degToRad;

  const cubeGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16); // partagée par les 4 icônes
  const icons = [
    { angle: 160, mat: MAT.green, rot: [0.35, 0.5, 0.1] },
    { angle: 125, mat: MAT.orange, rot: [-0.2, 0.7, 0.25] },
    { angle: 55, mat: MAT.cyan, rot: [0.3, -0.6, -0.2] },
    { angle: 20, mat: MAT.violet, rot: [-0.3, -0.45, -0.1] },
  ];
  for (const { angle, mat, rot } of icons) {
    const a = toRad(angle);
    const cube = mesh(cubeGeo, mat);
    cube.position.set(Math.cos(a) * ARC_R, ARC_Y + Math.sin(a) * ARC_R, ARC_Z);
    cube.rotation.set(rot[0], rot[1], rot[2]);
    phone.add(cube);
  }

  // Globe au sommet de l'arc
  const globe = mesh(createGlobeGeometry(0.13), MAT.globe);
  globe.position.set(0, ARC_Y + ARC_R, ARC_Z);
  globe.rotation.set(0.4, 0.6, 0);
  phone.add(globe);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
