/**
 * 2012 — CRISPR-Cas9
 *
 * Double hélice d'ADN verticale : deux montants torsadés (TubeGeometry le long
 * d'une hélice) et 9 barreaux bicolores bleu/vert. Au milieu, une pince
 * mécanique blanc/orange entoure un barreau coupé en son centre, traversé par
 * un fin faisceau émissif rose-rouge (la coupe de précision).
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,1 × 1,83 × 1,1 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (la pince est tournée à
 * 45°, lisible de face comme de profil depuis la route).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   socle (cylindre 12 segments)                  48
 *   2 montants (tube 32 × 5)                     640
 *   2 embouts (icosaèdre, détail 0)               40
 *   18 demi-barreaux (cyl. 5 côtés ouverts)      180
 *   pince : 2 demi-tores (6 × 8)                 192
 *   2 pivots (box)                                24
 *   faisceau (cylindre 6 côtés)                   24
 *   TOTAL                                      1 148  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  plinth: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, flatShading: true }),
  strand: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, flatShading: true }),
  blue: new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  green: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.25, roughness: 0.4, flatShading: true }),
  white: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1, flatShading: true }),
  orange: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.1, flatShading: true }),
  laser: new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xf43f5e, emissiveIntensity: 2.5, roughness: 0.3 }),
};

// --- Dimensions
const PLINTH_H = 0.08;
const PLINTH_R = 0.55;
const HELIX_R = 0.35;      // rayon de l'hélice
const HELIX_Y0 = PLINTH_H; // départ des montants (sur le socle)
const HELIX_H = 1.7;       // hauteur des montants
const TURNS = 1.25;        // nombre de tours
const STRAND_R = 0.04;     // épaisseur des montants
const RUNGS = 9;           // nombre de barreaux (le 5e, au milieu, est coupé)
const MID = 4;
const RUNG_R = 0.02;
const CUT_GAP = 0.03;      // demi-largeur de la coupe dans le barreau central
const CLAMP_R = 0.12;      // rayon de la pince (dégage les barreaux voisins)
const CLAMP_TUBE = 0.028;

// Phase choisie pour que le barreau central (t = 0,5) pointe à 45° entre +X et +Z
const PHI_MID = Math.PI / 4;
const PHI0 = PHI_MID - TURNS * Math.PI * 2 * 0.5;

function helixPoint(t, phase, target = new THREE.Vector3()) {
  const a = PHI0 + phase + TURNS * Math.PI * 2 * t;
  return target.set(HELIX_R * Math.cos(a), HELIX_Y0 + HELIX_H * t, HELIX_R * Math.sin(a));
}

class HelixCurve extends THREE.Curve {
  constructor(phase) {
    super();
    this.phase = phase;
  }

  getPoint(t, target = new THREE.Vector3()) {
    return helixPoint(t, this.phase, target);
  }
}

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

  // --- Socle (base exactement à y = 0)
  const plinth = mesh(new THREE.CylinderGeometry(PLINTH_R, PLINTH_R + 0.03, PLINTH_H, 12), MAT.plinth);
  plinth.position.y = PLINTH_H / 2;
  group.add(plinth);

  // --- Deux montants torsadés, déphasés de 180° (leur pied est noyé dans le socle)
  const capGeo = new THREE.IcosahedronGeometry(STRAND_R * 1.15, 0); // partagée
  for (const phase of [0, Math.PI]) {
    group.add(mesh(new THREE.TubeGeometry(new HelixCurve(phase), 32, STRAND_R, 5, false), MAT.strand));
    const cap = mesh(capGeo, MAT.strand); // ferme l'extrémité haute du tube
    helixPoint(1, phase, cap.position);
    group.add(cap);
  }

  // --- Barreaux bicolores : chaque barreau = deux moitiés (bleu / vert, ordre alterné)
  const rungGeo = new THREE.CylinderGeometry(RUNG_R, RUNG_R, 1, 5, 1, true); // partagée
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let i = 0; i < RUNGS; i++) {
    const t = (i + 0.5) / RUNGS;
    helixPoint(t, 0, a);
    helixPoint(t, Math.PI, b);
    const center = new THREE.Vector3(0, a.y, 0);
    const [matA, matB] = i % 2 === 0 ? [MAT.blue, MAT.green] : [MAT.green, MAT.blue];

    if (i === MID) {
      // Barreau coupé : chaque moitié s'arrête à CUT_GAP du centre
      const toA = new THREE.Vector3().subVectors(a, center).normalize();
      group.add(link(rungGeo, matA, a, center.clone().addScaledVector(toA, CUT_GAP)));
      group.add(link(rungGeo, matB, b, center.clone().addScaledVector(toA, -CUT_GAP)));
    } else {
      group.add(link(rungGeo, matA, a, center));
      group.add(link(rungGeo, matB, b, center));
    }
  }

  // --- Pince Cas9 autour du barreau central (axe de l'anneau = axe du barreau)
  helixPoint((MID + 0.5) / RUNGS, 0, a);
  const clamp = new THREE.Group();
  clamp.position.set(0, a.y, 0);
  clamp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(a.x, 0, a.z).normalize());
  group.add(clamp);

  const jawGeo = new THREE.TorusGeometry(CLAMP_R, CLAMP_TUBE, 6, 8, Math.PI); // demi-anneau partagé
  clamp.add(mesh(jawGeo, MAT.white));                 // mâchoire haute
  const lowerJaw = mesh(jawGeo, MAT.orange);          // mâchoire basse
  lowerJaw.rotation.z = Math.PI;
  clamp.add(lowerJaw);

  const pivotGeo = new THREE.BoxGeometry(0.06, 0.05, 0.07); // charnières aux jonctions
  for (const side of [-1, 1]) {
    const pivot = mesh(pivotGeo, MAT.white);
    pivot.position.x = side * CLAMP_R;
    clamp.add(pivot);
  }

  // Faisceau de coupe : vertical, au centre de la pince, dans l'entaille du barreau
  const beam = mesh(new THREE.CylinderGeometry(0.008, 0.008, 2 * (CLAMP_R - CLAMP_TUBE) - 0.01, 6), MAT.laser, false);
  clamp.add(beam);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
