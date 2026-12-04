/**
 * 2036 — Traducteur neuronal universel
 *
 * Au centre, sur un présentoir : une oreillette ergonomique en blanc nacré
 * (coque ellipsoïdale, embout souple, tige inclinée vers l'avant) avec une
 * bague et un embout de tige en cuivre. De part et d'autre, deux bulles de
 * dialogue ovales (corail à gauche, bleu à droite) avec leurs « … » lumineux,
 * reliées au-dessus de l'oreillette par une onde sinusoïdale blanche lumineuse.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,8 × 1,37 × 0,7 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z.
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   présentoir : socle 16 seg. + colonne 8 + berceau 12     144
 *   coque (sphère 12 × 8)                                   168
 *   bague cuivre (tore 4 × 12)                               96
 *   embout (cylindre 10 segments)                            40
 *   tige + embout de tige (cylindres 8 segments)             64
 *   2 bulles (cylindres 12 seg.) + 2 pointes (cônes 4)      112
 *   6 points de suspension (icosaèdres, détail 0)           120
 *   onde (tube 60 × 4)                                      480
 *   TOTAL                                                 1 224  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  stand: new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.3, roughness: 0.6, flatShading: true }),
  pearl: new THREE.MeshStandardMaterial({ color: 0xf5f3ef, metalness: 0.15, roughness: 0.25 }),
  silicone: new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.6 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.85, roughness: 0.3, flatShading: true }),
  coral: new THREE.MeshStandardMaterial({ color: 0xff7f6b, emissive: 0xff7f6b, emissiveIntensity: 0.15, roughness: 0.5, flatShading: true }),
  blue: new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.15, roughness: 0.5, flatShading: true }),
  wave: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.3 }),
};

// --- Dimensions
const BASE_H = 0.08;
const COLUMN_H = 0.3;
const CRADLE_H = 0.04;
const CRADLE_TOP = BASE_H + COLUMN_H + CRADLE_H; // 0,42
const BODY = new THREE.Vector3(0.16, 0.13, 0.12); // demi-axes de la coque
const BUBBLE_X = 0.62;
const BUBBLE_Y = 1.15;
const BUBBLE_R = 0.22;
const BUBBLE_STRETCH = 1.3;  // bulles ovales
const BUBBLE_DEPTH = 0.08;
const WAVE_HALF = 0.36;      // l'onde entre dans chaque bulle
const WAVE_AMP = 0.12;
const WAVE_PERIODS = 3;

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/** Onde sinusoïdale d'une bulle à l'autre, amplitude maximale au-dessus de l'oreillette. */
class WaveCurve extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const envelope = Math.sin(Math.PI * t); // nulle aux extrémités : l'onde naît dans chaque bulle
    return target.set(
      -WAVE_HALF + 2 * WAVE_HALF * t,
      BUBBLE_Y + WAVE_AMP * Math.sin(Math.PI * 2 * WAVE_PERIODS * t) * envelope,
      0,
    );
  }
}

function createStand(group) {
  const base = mesh(new THREE.CylinderGeometry(0.3, 0.35, BASE_H, 16), MAT.stand);
  base.position.y = BASE_H / 2; // base exactement à y = 0
  group.add(base);

  const column = mesh(new THREE.CylinderGeometry(0.05, 0.06, COLUMN_H, 8), MAT.stand);
  column.position.y = BASE_H + COLUMN_H / 2;
  group.add(column);

  const cradle = mesh(new THREE.CylinderGeometry(0.09, 0.07, CRADLE_H, 12), MAT.copper);
  cradle.position.y = BASE_H + COLUMN_H + CRADLE_H / 2;
  group.add(cradle);
}

function createEarbud(group) {
  const bud = new THREE.Group();
  bud.position.y = CRADLE_TOP + BODY.y; // la coque repose sur le berceau
  bud.rotation.y = -0.5;                // embout tourné vers l'avant-droite
  group.add(bud);

  // Coque nacrée
  const body = mesh(new THREE.SphereGeometry(1, 12, 8), MAT.pearl);
  body.scale.copy(BODY);
  bud.add(body);

  // Bague cuivre + embout auriculaire (vers +X local)
  const collar = mesh(new THREE.TorusGeometry(0.065, 0.012, 4, 12), MAT.copper);
  collar.rotation.y = Math.PI / 2;
  collar.position.x = 0.145;
  bud.add(collar);

  const tip = mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 10), MAT.silicone);
  tip.rotation.z = -Math.PI / 2; // petit diamètre vers l'extérieur
  tip.position.x = 0.19;
  bud.add(tip);

  // Tige inclinée vers l'avant et le bas, terminée par un embout cuivre (passe au-delà du berceau)
  const dir = new THREE.Vector3(0, -0.5, Math.sqrt(3) / 2);
  const toBody = dir.clone().negate();

  const stem = mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.2, 8), MAT.pearl);
  stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), toBody); // gros diamètre côté coque
  stem.position.copy(dir).multiplyScalar(0.12);
  bud.add(stem);

  const cap = mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.035, 8), MAT.copper);
  cap.quaternion.copy(stem.quaternion);
  cap.position.copy(dir).multiplyScalar(0.235);
  bud.add(cap);
}

function createBubbles(group) {
  const bubbleGeo = new THREE.CylinderGeometry(BUBBLE_R, BUBBLE_R, BUBBLE_DEPTH, 12).rotateX(Math.PI / 2);
  const tailGeo = new THREE.ConeGeometry(0.06, 0.12, 4);
  const dotGeo = new THREE.IcosahedronGeometry(0.025, 0);

  for (const [s, mat] of [[-1, MAT.coral], [1, MAT.blue]]) {
    const x = s * BUBBLE_X;

    const bubble = mesh(bubbleGeo, mat);
    bubble.position.set(x, BUBBLE_Y, 0);
    bubble.scale.x = BUBBLE_STRETCH;
    group.add(bubble);

    // Pointe de la bulle, vers le bas et vers l'oreillette
    const tail = mesh(tailGeo, mat);
    tail.position.set(x - s * 0.14, BUBBLE_Y - 0.24, 0);
    tail.rotation.z = Math.PI - s * 0.5;
    tail.scale.z = 0.6;
    group.add(tail);

    // « … » lumineux sur la face avant
    for (const dx of [-0.1, 0, 0.1]) {
      const dot = mesh(dotGeo, MAT.wave, false);
      dot.position.set(x + dx, BUBBLE_Y, BUBBLE_DEPTH / 2 + 0.012);
      group.add(dot);
    }
  }

  // Onde lumineuse qui relie les deux bulles
  group.add(mesh(new THREE.TubeGeometry(new WaveCurve(), 60, 0.012, 4, false), MAT.wave, false));
}

export function createModel() {
  const group = new THREE.Group();

  createStand(group);
  createEarbud(group);
  createBubbles(group);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
