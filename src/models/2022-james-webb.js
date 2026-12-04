/**
 * 2022 — Télescope spatial James Webb
 *
 * À la base : bouclier thermique en losange, 3 fines couches argentées
 * superposées (légèrement décroissantes, séparées par un vide). Une colonne
 * centrale traverse le bouclier et porte le miroir primaire : 18 hexagones
 * dorés en nid d'abeille (2 couronnes autour d'un centre vide, comme le vrai),
 * sur une plaque arrière sombre. Un trépied tient le miroir secondaire devant.
 *
 * Contrat : createModel() → THREE.Group, statique, ~2,0 × 1,73 × 1,3 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (le miroir regarde +Z).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   bouclier : 3 couches (prisme à 4 côtés)          48
 *   colonne (box)                                    12
 *   plaque arrière (prisme hexagonal)                24
 *   18 segments du miroir (prismes hexagonaux)      432
 *   miroir secondaire (prisme hexagonal)             24
 *   trépied (3 cylindres 4 côtés, ouverts)           24
 *   TOTAL                                           564  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  shieldA: new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.8, roughness: 0.3, flatShading: true }),
  shieldB: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.8, roughness: 0.35, flatShading: true }),
  gold: new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.15, flatShading: true }),
  structure: new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.5, roughness: 0.5, flatShading: true }),
  strut: new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.4, flatShading: true }),
};

// --- Dimensions
const SHIELD_HALF_X = 1.0;   // demi-diagonale du losange en X
const SHIELD_HALF_Z = 0.65;  // demi-diagonale du losange en Z
const LAYER_T = 0.012;       // épaisseur d'une couche
const LAYER_STEP = 0.045;    // écart entre couches
const LAYER_SCALES = [1, 0.94, 0.88];

const MIRROR_Y = 1.22;       // centre du miroir
const MIRROR_Z = -0.12;
const MIRROR_TILT = 0.2;     // légèrement incliné vers l'arrière
const HEX_SPACING = 0.13;    // rayon de la grille hexagonale
const HEX_R = 0.122;         // rayon d'un segment (< espacement → fins joints visibles)
const SECONDARY_DIST = 0.62; // distance du miroir secondaire devant le primaire

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Cylindre entre deux points, à partir d'une géométrie unitaire partagée (hauteur 1). */
function link(unitGeo, material, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(unitGeo, material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length(), 1);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Bouclier thermique : prisme à 4 côtés (sommets sur les axes X et Z) étiré en losange
  const layerGeo = new THREE.CylinderGeometry(1, 1, LAYER_T, 4); // partagée
  LAYER_SCALES.forEach((k, i) => {
    const layer = mesh(layerGeo, i % 2 === 0 ? MAT.shieldA : MAT.shieldB);
    layer.scale.set(SHIELD_HALF_X * k, 1, SHIELD_HALF_Z * k);
    layer.position.y = LAYER_T / 2 + i * LAYER_STEP; // couche du bas posée exactement à y = 0
    group.add(layer);
  });

  // --- Colonne centrale : traverse le bouclier et porte le miroir par l'arrière
  const towerH = MIRROR_Y;
  const tower = mesh(new THREE.BoxGeometry(0.14, towerH, 0.14), MAT.structure);
  tower.position.set(0, towerH / 2, -0.2);
  group.add(tower);

  // --- Miroir primaire (repère local : face vers +Z)
  const mirror = new THREE.Group();
  mirror.position.set(0, MIRROR_Y, MIRROR_Z);
  mirror.rotation.x = -MIRROR_TILT;
  group.add(mirror);

  // Plaque arrière sombre
  const backGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.02, 6).rotateY(Math.PI / 6).rotateX(Math.PI / 2);
  const back = mesh(backGeo, MAT.structure);
  back.position.z = -0.03;
  mirror.add(back);

  // 18 segments hexagonaux (pointe en haut) : couronnes 1 et 2 d'une grille axiale
  const hexGeo = new THREE.CylinderGeometry(HEX_R, HEX_R, 0.03, 6).rotateX(Math.PI / 2); // partagée
  for (let q = -2; q <= 2; q++) {
    for (let r = -2; r <= 2; r++) {
      const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      if (ring !== 1 && ring !== 2) continue; // centre vide, comme sur le JWST
      const tile = mesh(hexGeo, MAT.gold);
      tile.position.set(HEX_SPACING * Math.sqrt(3) * (q + r / 2), HEX_SPACING * 1.5 * r, 0);
      mirror.add(tile);
    }
  }

  // Miroir secondaire, face tournée vers le primaire
  const secondary = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 6).rotateX(Math.PI / 2), MAT.gold);
  secondary.position.z = SECONDARY_DIST;
  mirror.add(secondary);

  // Trépied : 3 jambes du bord du primaire au secondaire
  const strutGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true); // partagée
  const tip = new THREE.Vector3(0, 0, SECONDARY_DIST - 0.01);
  for (const deg of [90, 210, 330]) {
    const a = THREE.MathUtils.degToRad(deg);
    const foot = new THREE.Vector3(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.02);
    mirror.add(link(strutGeo, MAT.strut, foot, tip));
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
