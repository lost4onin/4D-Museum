/**
 * 2033 — Ordinateur quantique & stockage de données sur ADN
 *
 * Sur une dalle commune :
 * - à gauche (-X) : un portique minimaliste (2 montants + traverse) auquel est
 *   suspendu un « lustre » cryogénique : 3 plateaux dorés décroissants reliés
 *   par de fins câbles verticaux, une tige centrale et une puce violette lumineuse
 *   sous le dernier plateau ;
 * - à droite (+X) : une fiole cylindrique en verre bouchée, posée sur un petit
 *   socle, abritant une micro double hélice cyan lumineuse.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,8 × 1,85 × 0,9 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   dalle (box)                                       12
 *   portique : 2 montants + traverse (box)            36
 *   suspente + tige centrale (cyl. 6 côtés ouverts)   24
 *   3 plateaux (cylindres 16 segments)               192
 *   12 câbles (cyl. 4 côtés ouverts)                  96
 *   puce (cylindre 8 segments)                        32
 *   socle de la fiole (cylindre 12 segments)          48
 *   fiole (cylindre 14 segments)                      56
 *   bouchon (cylindre 10 segments)                    40
 *   double hélice (2 tubes 24 × 4)                   384
 *   7 barreaux (cyl. 4 côtés ouverts)                 56
 *   TOTAL                                            976  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  base: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8, flatShading: true }),
  frame: new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.4, roughness: 0.4, flatShading: true }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.25, flatShading: true }),
  cable: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.7, roughness: 0.35, flatShading: true }),
  qubit: new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 1.2, roughness: 0.3, flatShading: true }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, roughness: 0.05, metalness: 0,
    transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide,
  }),
  stopper: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, flatShading: true }),
  dna: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 1.5, roughness: 0.3, flatShading: true }),
};

// --- Dimensions
const BASE_H = 0.04;

// Lustre cryogénique (gauche)
const GANTRY_X = -0.45;
const GANTRY_HALF = 0.38;
const POST_H = 1.76;
const BEAM_Y = BASE_H + POST_H; // dessous de la traverse
const PLATE_T = 0.035;
const PLATES = [
  { y: 1.45, r: 0.3 },
  { y: 1.1, r: 0.23 },
  { y: 0.75, r: 0.16 },
];

// Fiole ADN (droite)
const VIAL_X = 0.5;
const SOCLE_H = 0.08;
const VIAL_R = 0.13;
const VIAL_H = 0.7;
const VIAL_Y0 = BASE_H + SOCLE_H + 0.002; // 2 mm au-dessus du socle : pas de z-fighting
const DNA_R = 0.055;
const DNA_Y0 = VIAL_Y0 + 0.06;
const DNA_H = 0.56;
const DNA_TURNS = 2.5;

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Cylindre entre deux points, à partir d'une géométrie unitaire partagée (hauteur 1). */
function link(unitGeo, material, a, b, castShadow = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(unitGeo, material, castShadow);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length(), 1);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

function dnaPoint(t, phase, target = new THREE.Vector3()) {
  const a = phase + DNA_TURNS * Math.PI * 2 * t;
  return target.set(VIAL_X + DNA_R * Math.cos(a), DNA_Y0 + DNA_H * t, DNA_R * Math.sin(a));
}

class DnaCurve extends THREE.Curve {
  constructor(phase) {
    super();
    this.phase = phase;
  }

  getPoint(t, target = new THREE.Vector3()) {
    return dnaPoint(t, this.phase, target);
  }
}

function createCryostat(group) {
  // Portique : 2 montants posés sur la dalle + traverse
  const postGeo = new THREE.BoxGeometry(0.05, POST_H, 0.05);
  for (const s of [-1, 1]) {
    const post = mesh(postGeo, MAT.frame);
    post.position.set(GANTRY_X + s * GANTRY_HALF, BASE_H + POST_H / 2, 0);
    group.add(post);
  }
  const beam = mesh(new THREE.BoxGeometry(2 * GANTRY_HALF + 0.05, 0.05, 0.06), MAT.frame);
  beam.position.set(GANTRY_X, BEAM_Y + 0.025, 0);
  group.add(beam);

  const thinGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1, true); // suspente, tige
  const cableGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 4, 1, true);

  // Suspente : de la traverse au premier plateau
  const top = PLATES[0];
  group.add(link(thinGeo, MAT.frame, new THREE.Vector3(GANTRY_X, BEAM_Y, 0), new THREE.Vector3(GANTRY_X, top.y + PLATE_T / 2, 0)));

  // Plateaux dorés décroissants
  for (const { y, r } of PLATES) {
    const plate = mesh(new THREE.CylinderGeometry(r, r, PLATE_T, 16), MAT.gold);
    plate.position.set(GANTRY_X, y, 0);
    group.add(plate);
  }

  // Câbles verticaux entre plateaux successifs (6 par étage, sur 80 % du rayon inférieur)
  for (let i = 0; i < PLATES.length - 1; i++) {
    const upper = PLATES[i];
    const lower = PLATES[i + 1];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3 + Math.PI / 6;
      const x = GANTRY_X + Math.cos(a) * lower.r * 0.8;
      const z = Math.sin(a) * lower.r * 0.8;
      group.add(link(cableGeo, MAT.cable, new THREE.Vector3(x, upper.y - PLATE_T / 2, z), new THREE.Vector3(x, lower.y + PLATE_T / 2, z)));
    }
  }

  // Tige centrale + puce quantique sous le dernier plateau
  const bottom = PLATES[PLATES.length - 1];
  const chipY = bottom.y - PLATE_T / 2 - 0.06;
  group.add(link(thinGeo, MAT.cable, new THREE.Vector3(GANTRY_X, top.y, 0), new THREE.Vector3(GANTRY_X, chipY, 0)));

  const chip = mesh(new THREE.CylinderGeometry(0.05, 0.025, 0.12, 8), MAT.qubit);
  chip.position.set(GANTRY_X, chipY, 0);
  group.add(chip);
}

function createVial(group) {
  const socle = mesh(new THREE.CylinderGeometry(0.2, 0.22, SOCLE_H, 12), MAT.base);
  socle.position.set(VIAL_X, BASE_H + SOCLE_H / 2, 0);
  group.add(socle);

  // Contenu (opaque) d'abord : double hélice + barreaux
  for (const phase of [0, Math.PI]) {
    group.add(mesh(new THREE.TubeGeometry(new DnaCurve(phase), 24, 0.012, 4, false), MAT.dna, false));
  }
  const rungGeo = new THREE.CylinderGeometry(0.006, 0.006, 1, 4, 1, true);
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    group.add(link(rungGeo, MAT.dna, dnaPoint(t, 0), dnaPoint(t, Math.PI), false));
  }

  // Fiole en verre (ne projette pas d'ombre) + bouchon
  const glass = mesh(new THREE.CylinderGeometry(VIAL_R, VIAL_R, VIAL_H, 14), MAT.glass, false);
  glass.position.set(VIAL_X, VIAL_Y0 + VIAL_H / 2, 0);
  group.add(glass);

  const stopper = mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.07, 10), MAT.stopper);
  stopper.position.set(VIAL_X, VIAL_Y0 + VIAL_H + 0.02, 0); // enfoncé dans le goulot
  group.add(stopper);
}

export function createModel() {
  const group = new THREE.Group();

  // --- Dalle commune (base exactement à y = 0)
  const base = mesh(new THREE.BoxGeometry(1.8, BASE_H, 0.9), MAT.base);
  base.position.y = BASE_H / 2;
  group.add(base);

  createCryostat(group);
  createVial(group);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
