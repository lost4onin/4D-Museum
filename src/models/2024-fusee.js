/**
 * 2024 — Fusée réutilisable rattrapée par sa tour
 *
 * Sur le côté gauche (-X) : une tour treillis (4 piliers, ceintures horizontales,
 * croisillons en façade) avec un chariot portant deux bras horizontaux ouverts.
 * Entre les bras : un lanceur blanc et noir à la verticale, 4 ailettes en grille
 * en haut, 3 tuyères, et une légère lueur orangée translucide sous les tuyères,
 * au-dessus de son plot d'appui.
 *
 * Contrat : createModel() → THREE.Group, statique, ~0,94 × 1,86 × 0,6 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (croisillons en façade).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   tour : 4 piliers + 24 ceintures + 5 croisillons (box)   396
 *   chariot + 2 bras (box)                                    36
 *   plot d'appui (cylindre 12 segments)                       48
 *   lueur : disque (12) + cône ouvert (≤ 20)                  32
 *   3 tuyères (cylindres 8 côtés, ouverts)                    48
 *   corps (cylindre 12 segments)                              48
 *   2 bandes noires (cylindres 12 segments)                   96
 *   4 ailettes en grille × 4 barreaux (box)                  192
 *   TOTAL (mesuré dans viewer.html)                          886  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.6, roughness: 0.45, flatShading: true }),
  arm: new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.5, roughness: 0.4, flatShading: true }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.85, flatShading: true }),
  white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 }),
  black: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5, metalness: 0.2 }),
  fin: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.7, roughness: 0.35, flatShading: true }),
  nozzle: new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.4, flatShading: true, side: THREE.DoubleSide }),
  glow: new THREE.MeshStandardMaterial({
    color: 0xfdba74, emissive: 0xf97316, emissiveIntensity: 1.5,
    transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide,
  }),
};

// --- Dimensions
const TOWER_X = -0.3;   // centre de la tour
const TOWER_HALF = 0.15;
const TOWER_H = 1.86;
const LEVEL = 0.3;      // pas des ceintures
const ROCKET_X = 0.2;   // axe du lanceur
const ROCKET_R = 0.12;
const PAD_H = 0.06;
const BODY_Y0 = 0.28;   // bas du corps (au-dessus des tuyères et de la lueur)
const BODY_H = 1.45;
const ARM_Y = 1.4;
const ARM_L = 0.65;
const ARM_OPEN = THREE.MathUtils.degToRad(17); // ouverture de chaque bras
const FIN_Y = 1.62;

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function createTower(group) {
  const pillarGeo = new THREE.BoxGeometry(0.04, TOWER_H, 0.04);
  const beamX = new THREE.BoxGeometry(2 * TOWER_HALF, 0.03, 0.03);
  const beamZ = new THREE.BoxGeometry(0.03, 0.03, 2 * TOWER_HALF);
  const diagGeo = new THREE.BoxGeometry(LEVEL * Math.SQRT2, 0.025, 0.025);

  // 4 piliers d'angle, posés à y = 0
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = mesh(pillarGeo, MAT.steel);
      p.position.set(TOWER_X + sx * TOWER_HALF, TOWER_H / 2, sz * TOWER_HALF);
      group.add(p);
    }
  }

  // Ceintures horizontales tous les 0,3 (4 côtés)
  for (let y = LEVEL; y < TOWER_H; y += LEVEL) {
    for (const s of [-1, 1]) {
      const bx = mesh(beamX, MAT.steel);
      bx.position.set(TOWER_X, y, s * TOWER_HALF);
      group.add(bx);
      const bz = mesh(beamZ, MAT.steel);
      bz.position.set(TOWER_X + s * TOWER_HALF, y, 0);
      group.add(bz);
    }
  }

  // Croisillons en façade (+Z), en zigzag, à partir de la 1re ceinture (rien sous y = 0)
  for (let i = 0, y = LEVEL; y + LEVEL < TOWER_H; i++, y += LEVEL) {
    const d = mesh(diagGeo, MAT.steel);
    d.position.set(TOWER_X, y + LEVEL / 2, TOWER_HALF);
    d.rotation.z = i % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
    group.add(d);
  }
}

function createArms(group) {
  // Chariot sur la face intérieure de la tour
  const carriage = mesh(new THREE.BoxGeometry(0.06, 0.14, 0.3), MAT.arm);
  carriage.position.set(TOWER_X + TOWER_HALF + 0.05, ARM_Y, 0);
  group.add(carriage);

  // Deux bras horizontaux ouverts, de part et d'autre du lanceur (pivot à l'origine du bras)
  const armGeo = new THREE.BoxGeometry(ARM_L, 0.08, 0.05).translate(ARM_L / 2, 0, 0);
  for (const s of [-1, 1]) {
    const arm = mesh(armGeo, MAT.arm);
    arm.position.set(TOWER_X + TOWER_HALF + 0.04, ARM_Y, s * 0.08);
    arm.rotation.y = -s * ARM_OPEN; // le bras côté +Z s'ouvre vers +Z, l'autre vers -Z
    group.add(arm);
  }
}

function createRocket(group) {
  // Plot d'appui + lueur au sol (base à y = 0)
  const pad = mesh(new THREE.CylinderGeometry(0.22, 0.25, PAD_H, 12), MAT.concrete);
  pad.position.set(ROCKET_X, PAD_H / 2, 0);
  group.add(pad);

  const glowDisk = mesh(new THREE.CircleGeometry(0.13, 12), MAT.glow, false);
  glowDisk.rotation.x = -Math.PI / 2;
  glowDisk.position.set(ROCKET_X, PAD_H + 0.001, 0);
  group.add(glowDisk);

  // Cône de lueur, pointe vers le bas, entre le plot et les tuyères
  const glowCone = mesh(new THREE.CylinderGeometry(0.1, 0, 0.14, 10, 1, true), MAT.glow, false);
  glowCone.position.set(ROCKET_X, BODY_Y0 - 0.08 - 0.07, 0);
  group.add(glowCone);

  // 3 tuyères
  const nozzleGeo = new THREE.CylinderGeometry(0.025, 0.045, 0.08, 8, 1, true);
  for (const deg of [90, 210, 330]) {
    const a = THREE.MathUtils.degToRad(deg);
    const n = mesh(nozzleGeo, MAT.nozzle);
    n.position.set(ROCKET_X + Math.cos(a) * 0.055, BODY_Y0 - 0.04, Math.sin(a) * 0.055);
    group.add(n);
  }

  // Corps blanc + bandes noires (interétage en haut, section moteurs en bas)
  const body = mesh(new THREE.CylinderGeometry(ROCKET_R, ROCKET_R, BODY_H, 12), MAT.white);
  body.position.set(ROCKET_X, BODY_Y0 + BODY_H / 2, 0);
  group.add(body);

  const topBand = mesh(new THREE.CylinderGeometry(ROCKET_R + 0.003, ROCKET_R + 0.003, 0.18, 12), MAT.black);
  topBand.position.set(ROCKET_X, BODY_Y0 + BODY_H - 0.09 + 0.003, 0); // dépasse de 3 mm : pas de z-fighting
  group.add(topBand);

  const lowBand = mesh(new THREE.CylinderGeometry(ROCKET_R + 0.003, ROCKET_R + 0.003, 0.12, 12), MAT.black);
  lowBand.position.set(ROCKET_X, BODY_Y0 + 0.06 - 0.003, 0);
  group.add(lowBand);

  // 4 ailettes en grille, à 45° (hors de l'axe de la tour et des bras)
  const radialBar = new THREE.BoxGeometry(0.14, 0.04, 0.012);
  const crossBar = new THREE.BoxGeometry(0.012, 0.04, 0.1);
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Group();
    fin.position.set(ROCKET_X, FIN_Y, 0);
    fin.rotation.y = Math.PI / 4 + (k * Math.PI) / 2; // repère local : +X = direction radiale
    group.add(fin);

    for (const z of [-0.045, 0.045]) {
      const bar = mesh(radialBar, MAT.fin);
      bar.position.set(ROCKET_R + 0.07, 0, z);
      fin.add(bar);
    }
    for (const x of [ROCKET_R + 0.01, ROCKET_R + 0.135]) {
      const bar = mesh(crossBar, MAT.fin);
      bar.position.set(x, 0, 0);
      fin.add(bar);
    }
  }
}

export function createModel() {
  const group = new THREE.Group();

  createTower(group);
  createArms(group);
  createRocket(group);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
