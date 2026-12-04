/**
 * 2019 — Première image d'un trou noir (M87*)
 *
 * Une sphère d'un noir absolu (MeshBasicMaterial : insensible à la lumière),
 * cerclée d'un fin anneau de photons blanc-jaune très lumineux tourné vers +Z.
 * Autour, deux tores inclinés et entrecroisés (orange vif / rouge profond)
 * figurent le disque d'accrétion, avec 8 débris octaédriques figés.
 * L'ensemble flotte sur une tige discrète plantée dans un petit socle, qui
 * fournit la base à Y = 0.
 *
 * Contrat : createModel() → THREE.Group, statique, ~2,0 × 1,53 × 1,8 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   horizon (sphère 16 × 10)                     288
 *   anneau de photons (tore 4 × 36)              288
 *   2 disques d'accrétion (tores 5 × 28)         560
 *   8 débris (octaèdres)                          64
 *   socle (cylindre 12 segments)                  48
 *   tige (cylindre 5 côtés, ouvert)               10
 *   TOTAL                                      1 258  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  void: new THREE.MeshBasicMaterial({ color: 0x000000 }), // noir pur, aucun éclairage
  photon: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 2.5, roughness: 0.3 }),
  diskOrange: new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 1.2, roughness: 0.5, flatShading: true }),
  diskRed: new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xea580c, emissiveIntensity: 0.45, roughness: 0.6, flatShading: true }),
  debris: new THREE.MeshStandardMaterial({ color: 0x57534e, emissive: 0xea580c, emissiveIntensity: 0.25, roughness: 0.7, flatShading: true }),
  stand: new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.5, roughness: 0.4, flatShading: true }),
};

// --- Dimensions
const CENTER_Y = 1.05;   // hauteur du centre du trou noir
const HOLE_R = 0.38;     // horizon
const PHOTON_R = 0.46;   // anneau de photons
const PHOTON_TUBE = 0.02;
const STAND_H = 0.06;
const ROD_Z = -0.1;      // tige décalée vers l'arrière pour ne pas traverser l'anneau de photons

// Débris figés autour du disque : position relative au centre, taille, rotation
const DEBRIS = [
  { p: [0.93, 0.12, 0.1], s: 0.05, r: [0.3, 0.8, 0.1] },
  { p: [-0.9, -0.15, 0.25], s: 0.06, r: [0.9, 0.2, 0.5] },
  { p: [0.55, 0.32, -0.7], s: 0.04, r: [0.1, 0.5, 1.1] },
  { p: [-0.5, -0.3, -0.72], s: 0.055, r: [1.2, 0.4, 0.3] },
  { p: [0.3, -0.38, 0.8], s: 0.04, r: [0.6, 1.0, 0.2] },
  { p: [-0.35, 0.42, 0.75], s: 0.035, r: [0.2, 0.3, 0.9] },
  { p: [0.85, -0.25, -0.35], s: 0.045, r: [0.7, 0.1, 0.6] },
  { p: [-0.82, 0.3, -0.3], s: 0.04, r: [0.4, 1.2, 0.8] },
];

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Socle + tige (base exactement à y = 0)
  const stand = mesh(new THREE.CylinderGeometry(0.3, 0.36, STAND_H, 12), MAT.stand);
  stand.position.y = STAND_H / 2;
  group.add(stand);

  // La tige monte du socle jusqu'à pénétrer légèrement dans le bas de l'horizon
  const rodTop = CENTER_Y - Math.sqrt(HOLE_R * HOLE_R - ROD_Z * ROD_Z) + 0.03;
  const rodH = rodTop - STAND_H;
  const rod = mesh(new THREE.CylinderGeometry(0.018, 0.018, rodH, 5, 1, true), MAT.stand);
  rod.position.set(0, STAND_H + rodH / 2, ROD_Z);
  group.add(rod);

  // --- Le trou noir : tout le reste est construit autour de son centre
  const hole = new THREE.Group();
  hole.position.y = CENTER_Y;
  group.add(hole);

  // Horizon : noir absolu
  hole.add(mesh(new THREE.SphereGeometry(HOLE_R, 16, 10), MAT.void));

  // Anneau de photons, face à +Z (comme sur l'image de l'EHT)
  hole.add(mesh(new THREE.TorusGeometry(PHOTON_R, PHOTON_TUBE, 4, 36), MAT.photon, false));

  // Disque d'accrétion : deux tores inclinés différemment, qui se croisent
  const diskA = mesh(new THREE.TorusGeometry(0.82, 0.06, 5, 28), MAT.diskOrange);
  diskA.rotation.set(Math.PI / 2 + 0.3, 0, 0.15);
  hole.add(diskA);

  const diskB = mesh(new THREE.TorusGeometry(0.76, 0.055, 5, 28), MAT.diskRed);
  diskB.rotation.set(Math.PI / 2 - 0.25, 0, -0.3);
  hole.add(diskB);

  // Débris figés (une seule géométrie, mise à l'échelle par débris)
  const debrisGeo = new THREE.OctahedronGeometry(1, 0);
  for (const { p, s, r } of DEBRIS) {
    const d = mesh(debrisGeo, MAT.debris);
    d.position.set(p[0], p[1], p[2]);
    d.rotation.set(r[0], r[1], r[2]);
    d.scale.setScalar(s);
    hole.add(d);
  }

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
