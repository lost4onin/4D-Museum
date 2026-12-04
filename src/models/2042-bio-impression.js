/**
 * 2042 — Bio-impression d'organes sur mesure
 *
 * Sur un plateau blanc : un portique épuré (4 montants aluminium, 2 rails
 * blancs, une traverse aluminium avec son chariot) entoure un bac cylindrique
 * en verre cerclé d'aluminium, rempli d'un gel bleu pâle translucide. Dans le
 * gel : un cœur anatomique stylisé low-poly rouge corail (deux lobes, une pointe
 * légèrement inclinée, deux départs de vaisseaux). La buse d'impression descend
 * du chariot et s'arrête juste au-dessus, avec une pointe lumineuse.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,4 × 1,32 × 1,1 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   plateau, 4 montants, 2 rails, traverse, chariot (box)    108
 *   buse : corps + cône (cylindres 8 segments)                64
 *   pointe lumineuse (icosaèdre, détail 0)                    20
 *   bac en verre (cylindre 20 côtés, ouvert)                  40
 *   cerclage (tore 4 × 20)                                   160
 *   gel (cylindre 20 segments)                                80
 *   cœur : 2 lobes (icosaèdres, détail 1) + pointe (cône 8)
 *          + 2 vaisseaux (cyl. 6 côtés ouverts)              200
 *   TOTAL                                                  ≈ 672  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, flatShading: true }),
  alu: new THREE.MeshStandardMaterial({ color: 0xc0c7d0, metalness: 0.8, roughness: 0.3, flatShading: true }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide,
  }),
  gel: new THREE.MeshStandardMaterial({
    color: 0xbfdbfe, emissive: 0x93c5fd, emissiveIntensity: 0.15, roughness: 0.2,
    transparent: true, opacity: 0.4, depthWrite: false,
  }),
  heart: new THREE.MeshStandardMaterial({ color: 0xf25f5c, emissive: 0x9f1239, emissiveIntensity: 0.2, roughness: 0.55, flatShading: true }),
  tip: new THREE.MeshStandardMaterial({ color: 0xfda4af, emissive: 0xfb7185, emissiveIntensity: 2, roughness: 0.3, flatShading: true }),
};

// --- Dimensions
const BASE_H = 0.06;
const POST_H = 1.2;
const FRAME_X = 0.6;
const FRAME_Z = 0.45;
const RAIL_Y = BASE_H + POST_H + 0.03; // rails et traverse posés sur les montants
const VAT_R = 0.42;
const VAT_H = 0.62;
const VAT_TOP = BASE_H + VAT_H;
const GEL_R = 0.4;
const GEL_H = 0.44;
const GEL_Y0 = BASE_H + 0.002;        // 2 mm au-dessus du plateau : pas de z-fighting
const HEART_Y = 0.3;
const NOZZLE_TIP = 0.58;               // juste au-dessus du cœur (sommet ≈ 0,52)

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

function box(w, h, d, material, x, y, z) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  return m;
}

function createFrame(group) {
  group.add(box(1.4, BASE_H, 1.1, MAT.white, 0, BASE_H / 2, 0)); // plateau : base à y = 0

  const postGeo = new THREE.BoxGeometry(0.05, POST_H, 0.05);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = mesh(postGeo, MAT.alu);
      post.position.set(sx * FRAME_X, BASE_H + POST_H / 2, sz * FRAME_Z);
      group.add(post);
    }
    group.add(box(0.06, 0.06, 2 * FRAME_Z + 0.05, MAT.white, sx * FRAME_X, RAIL_Y, 0)); // rail
  }

  group.add(box(2 * FRAME_X + 0.06, 0.06, 0.08, MAT.alu, 0, RAIL_Y, 0)); // traverse
}

function createPrintHead(group) {
  const carriageBottom = RAIL_Y - 0.03 - 0.14;
  group.add(box(0.16, 0.14, 0.14, MAT.white, 0, carriageBottom + 0.07, 0));

  // Corps de buse : du chariot jusqu'au cône
  const coneTop = NOZZLE_TIP + 0.1;
  const bodyH = carriageBottom - coneTop;
  const body = mesh(new THREE.CylinderGeometry(0.035, 0.035, bodyH, 8), MAT.alu);
  body.position.y = coneTop + bodyH / 2;
  group.add(body);

  const cone = mesh(new THREE.CylinderGeometry(0.035, 0.006, 0.1, 8), MAT.alu);
  cone.position.y = NOZZLE_TIP + 0.05;
  group.add(cone);

  const tip = mesh(new THREE.IcosahedronGeometry(0.014, 0), MAT.tip, false);
  tip.position.y = NOZZLE_TIP - 0.005;
  group.add(tip);
}

function createHeart(group) {
  const heart = new THREE.Group();
  heart.position.y = HEART_Y;
  heart.rotation.z = -0.25; // pointe légèrement déportée, comme un cœur anatomique
  group.add(heart);

  const lobeGeo = new THREE.IcosahedronGeometry(0.095, 1);
  for (const s of [-1, 1]) {
    const lobe = mesh(lobeGeo, MAT.heart);
    lobe.position.set(s * 0.065, 0.06, 0);
    heart.add(lobe);
  }

  const apex = mesh(new THREE.CylinderGeometry(0.14, 0, 0.22, 8), MAT.heart); // pointe vers le bas
  apex.position.y = -0.04;
  heart.add(apex);

  const vesselGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.1, 6, 1, true);
  const aorta = mesh(vesselGeo, MAT.heart);
  aorta.position.set(0.02, 0.17, -0.01);
  aorta.rotation.z = -0.2;
  heart.add(aorta);

  const pulmonary = mesh(vesselGeo, MAT.heart);
  pulmonary.position.set(-0.05, 0.15, -0.03);
  pulmonary.rotation.z = 0.35;
  heart.add(pulmonary);
}

function createVat(group) {
  // Gel (translucide) : le cœur opaque, ajouté avant, est dessiné en premier
  const gel = mesh(new THREE.CylinderGeometry(GEL_R, GEL_R, GEL_H, 20), MAT.gel, false);
  gel.position.y = GEL_Y0 + GEL_H / 2;
  group.add(gel);

  const glass = mesh(new THREE.CylinderGeometry(VAT_R, VAT_R, VAT_H, 20, 1, true), MAT.glass, false);
  glass.position.y = BASE_H + VAT_H / 2;
  group.add(glass);

  const rim = mesh(new THREE.TorusGeometry(VAT_R, 0.015, 4, 20), MAT.alu);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = VAT_TOP;
  group.add(rim);
}

export function createModel() {
  const group = new THREE.Group();

  createFrame(group);
  createPrintHead(group);
  createHeart(group);
  createVat(group);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
