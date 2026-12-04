/**
 * 2026 — Prisme-26 : L'Investigateur IA (exploit de l'équipe, Nuit de l'Info)
 *
 * Sur un socle hexagonal gris anthracite : un pupitre incliné portant un
 * document clair stylisé (3 lignes de texte en relief). Au-dessus, tenu par un
 * fin bras latéral métallique, un prisme triangulaire translucide cyan clair,
 * face triangulaire tournée vers +Z, pointe en haut, cerclé d'un anneau de
 * visée doré à 4 repères. Un faisceau blanc monte du document jusqu'au prisme,
 * qui le divise en 3 faisceaux divergents vers l'avant et le haut : vert
 * émeraude (fiabilité), ambre doré (incertitude), rouge corail (intox/biais).
 * 2 petits octaèdres dorés flottent à côté : l'analyse mathématique.
 *
 * Contrat : createModel() → THREE.Group, statique, 1,60 × 1,70 × 1,39 unités (mesuré),
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (mesuré dans viewer.html) :
 *   socle hexagonal + plateau (2 cylindres 6 côtés)         48
 *   pupitre : plaque + appui + 3 lignes de texte (box)       60
 *   bras : pied (32) + mât (32) + coude (20) + bras (24)    108
 *   prisme (cylindre 3 côtés)                                12
 *   anneau de visée (tore 4 × 24) + 4 repères (box)         240
 *   faisceau blanc + 3 faisceaux colorés (cylindres ouverts) 64
 *   2 octaèdres                                              16
 *   TOTAL                                                   548  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  socle: new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.4, roughness: 0.6, flatShading: true }),
  plateau: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.4, roughness: 0.55, flatShading: true }),
  paper: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8, flatShading: true }),
  text: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6, flatShading: true }),
  metal: new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3, flatShading: true }),
  prism: new THREE.MeshStandardMaterial({
    color: 0xa5f3fc, emissive: 0x0e7490, emissiveIntensity: 0.4,
    transparent: true, opacity: 0.55, depthWrite: false,
    metalness: 0.1, roughness: 0.1, flatShading: true,
  }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd4a017, emissive: 0xb45309, emissiveIntensity: 0.3, metalness: 0.85, roughness: 0.3, flatShading: true }),
  light: new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2,
    transparent: true, opacity: 0.75, depthWrite: false,
  }),
  emerald: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.5, roughness: 0.4 }),
  amber: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.5, roughness: 0.4 }),
  coral: new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xf43f5e, emissiveIntensity: 1.5, roughness: 0.4 }),
};

// --- Dimensions
const SOCLE_H = 0.12;
const PLATEAU_H = 0.02;
const TOP = SOCLE_H + PLATEAU_H;       // dessus du socle
const DOC_W = 0.62;                    // largeur du document
const DOC_L = 0.5;                     // longueur (dans la pente)
const DOC_T = 0.035;                   // épaisseur
const DOC_TILT = THREE.MathUtils.degToRad(30);
const DOC_FRONT_Z = 0.36;              // arête avant du document
const PRISM = new THREE.Vector3(0, 1.0, 0.1); // centre du prisme
const PRISM_R = 0.24;                  // rayon du triangle (pointe en haut)
const PRISM_D = 0.24;                  // profondeur selon Z
const RING_R = 0.34;
const POST_X = -0.6;

const UP = new THREE.Vector3(0, 1, 0);

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/** Cylindre unitaire (hauteur 1 selon Y) étiré et orienté de a vers b. */
function link(geometry, material, a, b, castShadow = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const m = mesh(geometry, material, castShadow);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  m.scale.set(1, dir.length(), 1);
  return m;
}

function createSocle(group) {
  // Hexagone à arêtes plates devant/derrière (rotation de 30°), base exactement à y = 0
  const socle = mesh(new THREE.CylinderGeometry(0.76, 0.8, SOCLE_H, 6), MAT.socle);
  socle.position.y = SOCLE_H / 2;
  socle.rotation.y = Math.PI / 6;
  group.add(socle);

  const plateau = mesh(new THREE.CylinderGeometry(0.68, 0.7, PLATEAU_H, 6), MAT.plateau);
  plateau.position.y = SOCLE_H + PLATEAU_H / 2;
  plateau.rotation.y = Math.PI / 6;
  group.add(plateau);
}

/** Pupitre incliné ; renvoie le centre de la face lisible (départ du faisceau blanc). */
function createDocument(group) {
  // Repère local : arête avant à l'origine, document vers -Z, épaisseur vers +Y
  const doc = new THREE.Group();
  doc.position.set(0, TOP, DOC_FRONT_Z);
  doc.rotation.x = DOC_TILT; // l'arête arrière se relève : la page regarde l'avant et le haut
  group.add(doc);

  const plate = mesh(new THREE.BoxGeometry(DOC_W, DOC_T, DOC_L), MAT.paper);
  plate.position.set(0, DOC_T / 2, -DOC_L / 2);
  doc.add(plate);

  // 3 lignes de texte en relief, la dernière plus courte (fin de paragraphe)
  const lines = [
    { z: -0.13, w: 0.46 },
    { z: -0.23, w: 0.46 },
    { z: -0.33, w: 0.3 },
  ];
  for (const { z, w } of lines) {
    const line = mesh(new THREE.BoxGeometry(w, 0.016, 0.04), MAT.text, false);
    line.position.set(-(0.46 - w) / 2, DOC_T + 0.008, z);
    doc.add(line);
  }

  // Appui sous l'arête arrière
  const support = mesh(new THREE.BoxGeometry(0.4, 0.22, 0.06), MAT.socle);
  support.position.set(0, TOP + 0.11, -0.04);
  group.add(support);

  doc.updateMatrixWorld(true);
  return doc.localToWorld(new THREE.Vector3(0, DOC_T, -DOC_L / 2));
}

function createArm(group) {
  const foot = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.04, 8), MAT.metal);
  foot.position.set(POST_X, TOP + 0.02, PRISM.z);
  group.add(foot);

  const post = link(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), MAT.metal,
    new THREE.Vector3(POST_X, TOP + 0.04, PRISM.z), new THREE.Vector3(POST_X, PRISM.y, PRISM.z));
  group.add(post);

  const elbow = mesh(new THREE.IcosahedronGeometry(0.03, 0), MAT.metal);
  elbow.position.set(POST_X, PRISM.y, PRISM.z);
  group.add(elbow);

  // Bras horizontal : traverse l'anneau et vient pincer le flanc gauche du prisme
  const flankX = -PRISM_R * Math.sin(Math.PI / 3) * (2 / 3); // flanc du triangle à mi-hauteur
  const arm = link(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), MAT.metal,
    new THREE.Vector3(POST_X, PRISM.y, PRISM.z), new THREE.Vector3(flankX, PRISM.y, PRISM.z));
  group.add(arm);
}

function createPrism(group) {
  // Cylindre à 3 côtés couché selon Z : face triangulaire vers +Z, pointe en haut
  const prism = mesh(new THREE.CylinderGeometry(PRISM_R, PRISM_R, PRISM_D, 3), MAT.prism, false);
  prism.position.copy(PRISM);
  prism.rotation.x = -Math.PI / 2;
  group.add(prism);

  // Anneau de visée doré dans le plan XY + 4 repères tournés vers le centre
  const ring = mesh(new THREE.TorusGeometry(RING_R, 0.016, 4, 24), MAT.gold);
  ring.position.copy(PRISM);
  group.add(ring);

  const tickGeo = new THREE.BoxGeometry(0.07, 0.016, 0.016);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const tick = mesh(tickGeo, MAT.gold);
    tick.position.set(PRISM.x + Math.cos(a) * (RING_R - 0.035), PRISM.y + Math.sin(a) * (RING_R - 0.035), PRISM.z);
    tick.rotation.z = a;
    group.add(tick);
  }
}

function createBeams(group, docCenter) {
  // Faisceau blanc : du document jusqu'au cœur du prisme (visible à travers lui)
  const white = link(new THREE.CylinderGeometry(0.022, 0.022, 1, 8, 1, true), MAT.light,
    docCenter, PRISM, false);
  group.add(white);

  // 3 faisceaux divergents, légèrement évasés vers leur extrémité (haut du cylindre = arrivée)
  const beamGeo = new THREE.CylinderGeometry(0.034, 0.018, 1, 8, 1, true);
  const start = new THREE.Vector3(PRISM.x, PRISM.y + 0.02, PRISM.z + PRISM_D / 2);
  const beams = [
    { mat: MAT.emerald, end: new THREE.Vector3(-0.6, 1.55, 0.62) }, // fiabilité
    { mat: MAT.amber, end: new THREE.Vector3(0, 1.68, 0.6) },       // incertitude
    { mat: MAT.coral, end: new THREE.Vector3(0.6, 1.55, 0.62) },    // intox / biais
  ];
  for (const { mat, end } of beams) {
    group.add(link(beamGeo, mat, start, end, false));
  }

  // 2 octaèdres dorés flottants : l'analyse mathématique
  const octaGeo = new THREE.OctahedronGeometry(0.07, 0);
  const octas = [
    { pos: [-0.55, 0.85, 0.45], rot: [0.4, 0.3, 0.2] },
    { pos: [0.52, 1.12, 0.48], rot: [-0.3, 0.6, -0.25] },
  ];
  for (const { pos, rot } of octas) {
    const o = mesh(octaGeo, MAT.gold);
    o.position.set(pos[0], pos[1], pos[2]);
    o.rotation.set(rot[0], rot[1], rot[2]);
    group.add(o);
  }
}

export function createModel() {
  const group = new THREE.Group();

  createSocle(group);
  const docCenter = createDocument(group);
  createArm(group);
  createPrism(group);
  createBeams(group, docCenter);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
