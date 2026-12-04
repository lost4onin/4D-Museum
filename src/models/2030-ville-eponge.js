/**
 * 2030 — Ville-Éponge & bilan des ODD
 *
 * Sur une dalle : deux tours asymétriques en béton clair. Leurs dalles
 * d'étage débordent d'un noyau vitré plus sombre en retrait (balcons en retrait),
 * avec un léger décalage d'un étage à l'autre. La tour haute est à gauche ; la
 * tour basse, à droite, est pivotée. Strates de végétation low-poly sur les toits,
 * jardinières sur les terrasses. Un ruban d'eau bleu tombe le long de la façade
 * avant de la tour haute et rejoint un petit bassin à son pied.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,8 × 1,9 × 1,5 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (cascade et bassin en façade).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   dalle, bassin (rebord + eau) : 3 box                     36
 *   éclaboussure (icosaèdre, détail 0)                       20
 *   cascade : 2 box                                          24
 *   tour haute : noyau + 4 dalles + toit + 2 jardinières     96
 *     toiture végétale : 2 strates + 3 arbustes              84
 *   tour basse : noyau + 3 dalles + toit + 2 jardinières     84
 *     toiture végétale : 2 strates + 2 arbustes              64
 *   TOTAL                                                   408  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  ground: new THREE.MeshStandardMaterial({ color: 0xa8a29e, roughness: 0.9, flatShading: true }),
  concrete: new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.8, flatShading: true }),
  glazing: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.3, roughness: 0.2, flatShading: true }),
  greenDark: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8, flatShading: true }),
  greenLight: new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.8, flatShading: true }),
  water: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.1, flatShading: true }),
  foam: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.4, flatShading: true }),
};

// --- Dimensions
const GROUND_H = 0.06;
const FLOOR = 0.3; // hauteur d'étage

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function box(w, h, d, material, x, y, z, castShadow = true) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material, castShadow);
  m.position.set(x, y, z);
  return m;
}

/** Arbuste low-poly : icosaèdre aplati (géométrie partagée). */
function shrub(geo, material, x, y, z, s) {
  const m = mesh(geo, material);
  m.position.set(x, y, z);
  m.scale.set(s, s * 0.8, s);
  return m;
}

/**
 * Tour générique dans son repère local (pied à y = GROUND_H, centrée en 0).
 * slabOffsets : décalage de chaque dalle d'étage, le long de offsetAxis ('x' ou 'z').
 */
function createTower({ w, d, h, slabOffsets, offsetAxis, planterLevels }) {
  const t = new THREE.Group();
  const top = GROUND_H + h;

  // Noyau vitré en retrait
  t.add(box(w, h, d, MAT.glazing, 0, GROUND_H + h / 2, 0));

  // Dalles d'étage débordantes (balcons), légèrement décalées d'un étage à l'autre
  const slabGeo = new THREE.BoxGeometry(w + 0.1, 0.035, d + 0.1);
  slabOffsets.forEach((off, i) => {
    const slab = mesh(slabGeo, MAT.concrete);
    slab.position.set(offsetAxis === 'x' ? off : 0, GROUND_H + FLOOR * (i + 1), offsetAxis === 'z' ? off : 0);
    t.add(slab);
  });

  // Toit
  t.add(box(w + 0.12, 0.05, d + 0.12, MAT.concrete, 0, top + 0.025, 0));

  // Jardinières en bord de terrasse, côté façade (+Z)
  const planterGeo = new THREE.BoxGeometry(w - 0.02, 0.05, 0.05);
  for (const level of planterLevels) {
    const p = mesh(planterGeo, MAT.greenLight);
    p.position.set(0, GROUND_H + FLOOR * level + 0.0175 + 0.025, (d + 0.1) / 2 - 0.03);
    t.add(p);
  }

  return { group: t, roofTop: top + 0.05 };
}

export function createModel() {
  const group = new THREE.Group();
  const shrubGeo = new THREE.IcosahedronGeometry(1, 0); // partagée par tous les arbustes

  // --- Dalle de sol (base exactement à y = 0)
  group.add(box(1.8, GROUND_H, 1.5, MAT.ground, 0, GROUND_H / 2, 0));

  // --- Tour haute (gauche)
  const A = createTower({
    w: 0.44, d: 0.4, h: 1.6,
    slabOffsets: [0.03, -0.03, 0.03, -0.03],
    offsetAxis: 'x',
    planterLevels: [1, 3],
  });
  A.group.position.set(-0.4, 0, -0.05);
  group.add(A.group);

  // Toiture végétale en strates
  const ra = A.roofTop;
  A.group.add(box(0.46, 0.06, 0.42, MAT.greenDark, 0, ra + 0.03, 0));
  const strataA = box(0.3, 0.06, 0.26, MAT.greenLight, 0, ra + 0.09, 0);
  strataA.rotation.y = 0.3;
  A.group.add(strataA);
  A.group.add(shrub(shrubGeo, MAT.greenDark, 0.15, ra + 0.15, 0.12, 0.06));
  A.group.add(shrub(shrubGeo, MAT.greenDark, -0.16, ra + 0.11, -0.12, 0.07));
  A.group.add(shrub(shrubGeo, MAT.greenLight, 0.03, ra + 0.16, -0.03, 0.06));

  // Cascade : ruban vertical devant la façade, puis rampe jusqu'au bassin
  const facadeZ = (0.4 + 0.1) / 2 + 0.01; // devant les dalles débordantes
  const ribbonX = 0.12;
  const fallTop = A.roofTop - 0.05;       // sort de sous le toit
  const fallBottom = 0.2;
  A.group.add(box(0.12, fallTop - fallBottom, 0.015, MAT.water, ribbonX, (fallTop + fallBottom) / 2, facadeZ));

  const rampStart = new THREE.Vector3(ribbonX, fallBottom, facadeZ);
  const rampEnd = new THREE.Vector3(ribbonX, 0.115, 0.42);
  const rampDir = new THREE.Vector3().subVectors(rampEnd, rampStart);
  const ramp = mesh(new THREE.BoxGeometry(0.12, 1, 0.015), MAT.water);
  ramp.position.copy(rampStart).addScaledVector(rampDir, 0.5);
  ramp.scale.y = rampDir.length();
  ramp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), rampDir.normalize());
  A.group.add(ramp);

  // Bassin au pied de la tour (le bord dépasse autour de l'eau)
  group.add(box(0.56, 0.05, 0.36, MAT.concrete, -0.28, GROUND_H + 0.025, 0.45));
  group.add(box(0.5, 0.02, 0.3, MAT.water, -0.28, 0.11, 0.45, false));
  const splash = shrub(shrubGeo, MAT.foam, -0.28, 0.125, 0.42, 0.05);
  splash.castShadow = false;
  group.add(splash);

  // --- Tour basse (droite), pivotée pour casser la symétrie
  const B = createTower({
    w: 0.42, d: 0.38, h: 1.1,
    slabOffsets: [0.03, -0.03, 0.03],
    offsetAxis: 'z',
    planterLevels: [1, 2],
  });
  B.group.position.set(0.42, 0, -0.15);
  B.group.rotation.y = -0.3;
  group.add(B.group);

  const rb = B.roofTop;
  B.group.add(box(0.44, 0.07, 0.4, MAT.greenDark, 0, rb + 0.035, 0));
  const strataB = box(0.26, 0.06, 0.22, MAT.greenLight, 0.04, rb + 0.1, -0.02);
  strataB.rotation.y = -0.4;
  B.group.add(strataB);
  B.group.add(shrub(shrubGeo, MAT.greenDark, 0.14, rb + 0.12, 0.1, 0.06));
  B.group.add(shrub(shrubGeo, MAT.greenLight, -0.12, rb + 0.16, -0.05, 0.07));

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
