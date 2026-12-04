/**
 * 2012 — Boson de Higgs & essor du Deep Learning
 *
 * À la base : anneau métallique horizontal (accélérateur du CERN) ponctué de
 * 4 détecteurs, avec une sphère dorée lumineuse en son centre (le boson).
 * Au-dessus : un réseau de neurones figé, 3 couches (3-4-3) de sphères cyan
 * reliées par de fins cylindres translucides. Une fine colonne relie le boson
 * au réseau (la physique fondamentale qui « alimente » l'IA).
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,74 × 1,78 × 1,74 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (le réseau se lit de face).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   anneau (tore 8 × 28)                      448
 *   4 détecteurs (box)                          48
 *   boson (icosaèdre, détail 1)                 80
 *   10 neurones (icosaèdre, détail 0)          200
 *   24 connexions + 1 colonne (cyl. 4 côtés,
 *      ouverts : 8 triangles chacun)           200
 *   TOTAL                                      976  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  ring: new THREE.MeshStandardMaterial({ color: 0xb8c2cf, metalness: 0.6, roughness: 0.35, flatShading: true }),
  detector: new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.5, flatShading: true }),
  boson: new THREE.MeshStandardMaterial({
    color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.25, flatShading: true,
  }),
  neuron: new THREE.MeshStandardMaterial({
    color: 0x67e8f9, emissive: 0x22d3ee, emissiveIntensity: 0.9, roughness: 0.3, flatShading: true,
  }),
  synapse: new THREE.MeshStandardMaterial({
    color: 0xa5f3fc, emissive: 0x0891b2, emissiveIntensity: 0.4,
    transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.4,
  }),
};

// --- Dimensions
const RING_R = 0.8;     // rayon de l'anneau
const RING_TUBE = 0.07; // épaisseur du tube
const NODE_R = 0.075;   // rayon des neurones
const LINK_R = 0.012;   // rayon des connexions

// Réseau 3-4-3 dans le plan XY (face à +Z) : x de chaque couche, y de chaque neurone
const LAYERS = [
  { x: -0.65, ys: [0.95, 1.25, 1.55] },
  { x: 0, ys: [0.8, 1.1, 1.4, 1.7] },
  { x: 0.65, ys: [0.95, 1.25, 1.55] },
];

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);

/** Cylindre fin entre deux points, à partir d'une géométrie unitaire partagée (hauteur 1). */
function link(unitGeo, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(unitGeo, MAT.synapse, false); // translucide : ne projette pas d'ombre
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(1, dir.length(), 1);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  return m;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Anneau de l'accélérateur, à plat ; 8 segments radiaux → un sommet tombe pile à y = 0
  const ring = mesh(new THREE.TorusGeometry(RING_R, RING_TUBE, 8, 28), MAT.ring);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = RING_TUBE; // base exactement à y = 0
  group.add(ring);

  // --- 4 détecteurs posés au sol, à cheval sur l'anneau
  const detectorGeo = new THREE.BoxGeometry(0.22, 0.22, 0.18); // partagée
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const d = mesh(detectorGeo, MAT.detector);
    d.position.set(Math.cos(a) * RING_R, 0.11, Math.sin(a) * RING_R);
    d.rotation.y = -a; // aligné sur la tangente de l'anneau
    group.add(d);
  }

  // --- Boson de Higgs : sphère dorée au centre de l'anneau
  const boson = mesh(new THREE.IcosahedronGeometry(0.2, 1), MAT.boson);
  boson.position.y = 0.25;
  group.add(boson);

  // --- Réseau de neurones
  const nodeGeo = new THREE.IcosahedronGeometry(NODE_R, 0);                  // partagée
  const linkGeo = new THREE.CylinderGeometry(LINK_R, LINK_R, 1, 4, 1, true); // partagée

  const layers = LAYERS.map(({ x, ys }) => ys.map((y) => new THREE.Vector3(x, y, 0)));

  for (const layer of layers) {
    for (const p of layer) {
      const n = mesh(nodeGeo, MAT.neuron);
      n.position.copy(p);
      group.add(n);
    }
  }

  // Connexions complètes entre couches successives (3×4 + 4×3 = 24)
  for (let l = 0; l < layers.length - 1; l++) {
    for (const a of layers[l]) {
      for (const b of layers[l + 1]) group.add(link(linkGeo, a, b));
    }
  }

  // Colonne lumineuse : du sommet du boson au neurone le plus bas de la couche centrale
  group.add(link(linkGeo, new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(0, 0.8 - NODE_R, 0)));

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
