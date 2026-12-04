/**
 * 2039 — Premier réacteur à fusion nucléaire commercial (tokamak)
 *
 * Sur un socle technique : 8 bobines magnétiques en forme de D, gris
 * anthracite, disposées en cercle autour d'un solénoïde central. Elles sont
 * extrudées à partir d'un profil en D évidé, jambe droite côté axe. Dans leurs
 * ouvertures, un anneau de plasma : une gaine violet électrique translucide
 * autour d'un cœur cyan très lumineux. Les 8 bobines laissent de larges vides
 * entre elles, ce qui garde le plasma bien visible.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,84 × 1,06 × 1,84 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (symétrique).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   8 bobines (extrusion en D évidé, 72 chacune)           576
 *   gaine de plasma (tore 8 × 28)                          448
 *   cœur de plasma (tore 4 × 28)                           224
 *   socle (cylindre 16 segments)                            64
 *   solénoïde central (cylindre 12 segments)                48
 *   TOTAL (mesuré dans viewer.html)                      1 360  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  socle: new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.5, roughness: 0.6, flatShading: true }),
  coil: new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.6, roughness: 0.4, flatShading: true }),
  solenoid: new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.7, roughness: 0.35, flatShading: true }),
  plasma: new THREE.MeshStandardMaterial({
    color: 0xa78bfa, emissive: 0x7c3aed, emissiveIntensity: 2.5,
    transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.3,
  }),
  core: new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 3, roughness: 0.3 }),
};

// --- Dimensions
const SOCLE_H = 0.1;
// Profil de bobine (u = distance à l'axe du réacteur, v = hauteur)
const COIL_IN = 0.22;  // jambe droite extérieure
const COIL_H = 0.48;   // demi-hauteur extérieure
const COIL_A = 0.62;   // demi-axe radial de l'arc extérieur (portée 0,84)
const HOLE_IN = 0.29;  // jambe droite de l'ouverture
const HOLE_H = 0.41;
const HOLE_A = 0.48;   // portée 0,77 → épaisseur de bobine 0,07 partout
const COIL_T = 0.06;   // épaisseur d'extrusion
const COIL_COUNT = 8;
const CENTER_Y = SOCLE_H + COIL_H; // bobines posées sur le socle
// Plasma centré dans l'ouverture des bobines
const PLASMA_R = (HOLE_IN + HOLE_IN + HOLE_A) / 2; // 0,53
const PLASMA_TUBE = 0.14;

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/** Profil en D évidé : jambe droite côté axe, arc elliptique vers l'extérieur. */
function createCoilShape() {
  const shape = new THREE.Shape();
  shape.moveTo(COIL_IN, -COIL_H);
  shape.lineTo(COIL_IN, COIL_H);
  shape.absellipse(COIL_IN, 0, COIL_A, COIL_H, Math.PI / 2, -Math.PI / 2, true);

  const hole = new THREE.Path();
  hole.moveTo(HOLE_IN, -HOLE_H);
  hole.lineTo(HOLE_IN, HOLE_H);
  hole.absellipse(HOLE_IN, 0, HOLE_A, HOLE_H, Math.PI / 2, -Math.PI / 2, true);
  shape.holes.push(hole);

  return shape;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Socle technique (base exactement à y = 0)
  const socle = mesh(new THREE.CylinderGeometry(0.88, 0.92, SOCLE_H, 16), MAT.socle);
  socle.position.y = SOCLE_H / 2;
  group.add(socle);

  // --- Solénoïde central
  const solenoid = mesh(new THREE.CylinderGeometry(0.15, 0.15, 2 * COIL_H, 12), MAT.solenoid);
  solenoid.position.y = CENTER_Y;
  group.add(solenoid);

  // --- 8 bobines en D (une géométrie partagée, tournée autour de l'axe vertical)
  const coilGeo = new THREE.ExtrudeGeometry(createCoilShape(), {
    depth: COIL_T,
    bevelEnabled: false,
    curveSegments: 3, // arcs à 6 segments : look low-poly
  }).translate(0, 0, -COIL_T / 2);

  for (let k = 0; k < COIL_COUNT; k++) {
    const coil = mesh(coilGeo, MAT.coil);
    coil.position.y = CENTER_Y;
    coil.rotation.y = (k * Math.PI * 2) / COIL_COUNT;
    group.add(coil);
  }

  // --- Plasma : cœur cyan opaque (dessiné d'abord) dans une gaine violette translucide
  const core = mesh(new THREE.TorusGeometry(PLASMA_R, 0.05, 4, 28), MAT.core, false);
  core.rotation.x = Math.PI / 2;
  core.position.y = CENTER_Y;
  group.add(core);

  const plasma = mesh(new THREE.TorusGeometry(PLASMA_R, PLASMA_TUBE, 8, 28), MAT.plasma, false);
  plasma.rotation.x = Math.PI / 2;
  plasma.position.y = CENTER_Y;
  group.add(plasma);

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
