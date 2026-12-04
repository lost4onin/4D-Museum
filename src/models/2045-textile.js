/**
 * 2045 — Textile thermo-cinétique (Concours Lépine du Siècle)
 *
 * Un mannequin minimaliste sans tête (pied, tige, buste) porte une veste
 * futuriste sans manches, low-poly, gris ardoise. Sur le torse et les épaules,
 * 6 fins filaments dorés lumineux aux tracés géométriques (segments droits et
 * coudes) épousent la surface de la veste et convergent vers un petit module
 * batterie hexagonal sur la poitrine.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,0 × 1,54 × 0,68 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (la batterie est sur la face avant).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   pied (cylindre 12 seg.) + tige (cylindre 6 seg.)       72
 *   buste (lathe 10 points × 10 segments)                 180
 *   veste (lathe 7 points × 10 segments)                  120
 *   6 filaments (tubes 16 × 4)                            768
 *   batterie + emblème (2 prismes hexagonaux)              48
 *   TOTAL                                               1 188  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  stand: new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.4, roughness: 0.5, flatShading: true }),
  mannequin: new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.7, flatShading: true }),
  vest: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.1, flatShading: true }),
  filament: new THREE.MeshStandardMaterial({ color: 0xfcd34d, emissive: 0xfbbf24, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 }),
  battery: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.6, roughness: 0.35, flatShading: true }),
};

// --- Dimensions
const STAND_H = 0.05;
const TORSO_Y = 0.58;   // bas du buste (la tige s'y enfonce)
const TORSO_SCALE = 1.2;
const SX = 1.2;         // élargissement des épaules
const SZ = 0.6;         // aplatissement avant/arrière
const LATHE_SEGMENTS = 10;

// Profils (rayon, hauteur) dans le repère du buste, avant mise à l'échelle
const TORSO_PROFILE = [
  [0, 0], [0.24, 0], [0.21, 0.15], [0.26, 0.35], [0.3, 0.5],
  [0.33, 0.6], [0.26, 0.66], [0.12, 0.7], [0.08, 0.78], [0, 0.8],
];
// Veste : 2 cm au-dessus du buste, ouverte à la taille et au col
const VEST_PROFILE = [
  [0.26, 0.02], [0.23, 0.15], [0.28, 0.35], [0.32, 0.5], [0.35, 0.6], [0.28, 0.67], [0.16, 0.71],
];

const BATTERY_Y = 0.42;
const BATTERY_R = 0.07;

// Filaments : points de passage (angle autour du buste, hauteur), 0 = face avant, signe = côté
const FILAMENT_PATHS = [
  [[0.85, 0.6], [0.45, 0.6], [0.12, 0.47]],  // épaule → coin haut de la batterie
  [[0.3, 0.68], [0.08, 0.56], [0.03, 0.49]], // col → pointe haute
  [[1.15, 0.18], [0.6, 0.18], [0.2, 0.42]],  // flanc → côté
];

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function latheFromProfile(profile) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), LATHE_SEGMENTS)
    .scale(SX, 1, SZ);
}

/** Rayon de la veste à la hauteur y (interpolation linéaire, comme le lathe). */
function vestRadius(y) {
  const p = VEST_PROFILE;
  if (y <= p[0][1]) return p[0][0];
  for (let i = 1; i < p.length; i++) {
    if (y <= p[i][1]) {
      const k = (y - p[i - 1][1]) / (p[i][1] - p[i - 1][1]);
      return p[i - 1][0] + k * (p[i][0] - p[i - 1][0]);
    }
  }
  return p[p.length - 1][0];
}

/** Point posé sur la veste (légèrement au-dessus), même paramétrage que LatheGeometry. */
function onVest(theta, y) {
  const r = vestRadius(y) + 0.006;
  return new THREE.Vector3(r * Math.sin(theta) * SX, y, r * Math.cos(theta) * SZ);
}

/** Filament : segments droits entre les points de passage, échantillonnés pour suivre la surface. */
function createFilamentGeometry(path, side) {
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [t0, y0] = path[i];
    const [t1, y1] = path[i + 1];
    for (let s = 0; s < 4; s++) {
      const k = s / 4;
      pts.push(onVest(side * (t0 + (t1 - t0) * k), y0 + (y1 - y0) * k));
    }
  }
  const [tEnd, yEnd] = path[path.length - 1];
  pts.push(onVest(side * tEnd, yEnd));
  // tension 0 : passages quasi rectilignes entre points → tracé « géométrique »
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0);
  return new THREE.TubeGeometry(curve, 16, 0.007, 4, false);
}

export function createModel() {
  const group = new THREE.Group();

  // --- Pied + tige (base exactement à y = 0)
  const stand = mesh(new THREE.CylinderGeometry(0.3, 0.34, STAND_H, 12), MAT.stand);
  stand.position.y = STAND_H / 2;
  group.add(stand);

  const poleH = TORSO_Y + 0.02 - STAND_H;
  const pole = mesh(new THREE.CylinderGeometry(0.025, 0.025, poleH, 6), MAT.stand);
  pole.position.y = STAND_H + poleH / 2;
  group.add(pole);

  // --- Buste, veste et filaments dans un même repère, agrandi uniformément
  const torso = new THREE.Group();
  torso.position.y = TORSO_Y;
  torso.scale.setScalar(TORSO_SCALE);
  group.add(torso);

  torso.add(mesh(latheFromProfile(TORSO_PROFILE), MAT.mannequin));
  torso.add(mesh(latheFromProfile(VEST_PROFILE), MAT.vest));

  for (const path of FILAMENT_PATHS) {
    for (const side of [-1, 1]) {
      torso.add(mesh(createFilamentGeometry(path, side), MAT.filament, false));
    }
  }

  // --- Module batterie hexagonal sur la poitrine (pointe en haut) + emblème lumineux
  const chestZ = vestRadius(BATTERY_Y) * SZ;
  const battery = mesh(new THREE.CylinderGeometry(BATTERY_R, BATTERY_R, 0.03, 6).rotateX(Math.PI / 2), MAT.battery);
  battery.position.set(0, BATTERY_Y, chestZ + 0.012);
  torso.add(battery);

  const emblem = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 6).rotateX(Math.PI / 2), MAT.filament, false);
  emblem.position.set(0, BATTERY_Y, chestZ + 0.012 + 0.015 + 0.006);
  torso.add(emblem);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
