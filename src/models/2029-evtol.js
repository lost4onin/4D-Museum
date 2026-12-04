/**
 * 2029 — Voiture volante eVTOL
 *
 * Un fuselage profilé blanc (goutte d'eau aplatie) avec une verrière sombre
 * teintée et un empennage en V, figé en vol stationnaire : son point le plus
 * bas est à 0,8 unité au-dessus d'un petit plot de balisage lumineux au sol.
 * Quatre bras latéraux courts portent chacun un rotor caréné horizontal
 * (anneau fin + disque translucide + moyeu) et un feu de position cyan.
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,78 × 1,39 × 1,3 unités,
 * centré en X/Z, base à Y = 0 (le plot), avant orienté vers +Z (le nez).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   fuselage (lathe 9 points × 12 segments)        192
 *   verrière (demi-sphère 12 × 4)                   84
 *   empennage en V (2 box)                          24
 *   4 bras (box)                                    48
 *   4 carénages (tores 4 × 16)                     512
 *   4 disques de rotor (cercles 16 segments)        64
 *   4 moyeux (cylindres 6 segments)                 96
 *   4 feux de position (icosaèdres, détail 0)       80
 *   plot : socle + lampe (cylindres 8 segments)     64
 *   TOTAL                                        1 164  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  body: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.15 }),
  canopy: new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x0c4a6e, emissiveIntensity: 0.15, metalness: 0.8, roughness: 0.1 }),
  duct: new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4, flatShading: true }),
  rotor: new THREE.MeshStandardMaterial({
    color: 0xcbd5e1, roughness: 0.4, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide,
  }),
  light: new THREE.MeshStandardMaterial({ color: 0xa5f3fc, emissive: 0x22d3ee, emissiveIntensity: 2, roughness: 0.3, flatShading: true }),
  beacon: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.7, flatShading: true }),
};

// --- Dimensions
const BEACON_TOP = 0.12;
const HOVER_GAP = 0.8;                       // vide entre le plot et le dessous du fuselage
const FUSE_R = 0.24;                         // rayon max du profil
const FUSE_FLATTEN = 0.8;                    // aplatissement vertical
const FUSE_BOTTOM = BEACON_TOP + HOVER_GAP;  // point le plus bas du fuselage
const AXIS_Y = FUSE_BOTTOM + FUSE_R * FUSE_FLATTEN;
const ROTOR_X = 0.62;
const ROTOR_Z = 0.35;
const DUCT_R = 0.22;
const DUCT_TUBE = 0.022;

// Profil de la goutte (rayon, position le long de l'axe) : queue en -Z, nez en +Z
const FUSE_PROFILE = [
  [0, -0.65], [0.06, -0.6], [0.12, -0.45], [0.19, -0.2], [0.24, 0.05],
  [0.23, 0.3], [0.18, 0.48], [0.1, 0.6], [0, 0.65],
];

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

export function createModel() {
  const group = new THREE.Group();

  // --- Plot de balisage au sol (base exactement à y = 0)
  const beacon = mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.08, 8), MAT.beacon);
  beacon.position.y = 0.04;
  group.add(beacon);

  const lamp = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), MAT.light, false);
  lamp.position.y = 0.1; // de 0,08 à 0,12
  group.add(lamp);

  // --- Fuselage : lathe autour de Y, couché le long de Z, puis aplati
  // (12 segments : un sommet tombe pile sous l'axe, le dessous est exactement à FUSE_BOTTOM)
  const fuseGeo = new THREE.LatheGeometry(FUSE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 12)
    .rotateX(Math.PI / 2)
    .scale(1, FUSE_FLATTEN, 1);
  const fuselage = mesh(fuseGeo, MAT.body);
  fuselage.position.y = AXIS_Y;
  group.add(fuselage);

  // Verrière teintée : demi-sphère étirée vers l'avant, posée sur le dessus
  const canopy = mesh(new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2), MAT.canopy);
  canopy.scale.set(0.17, 0.18, 0.36);
  canopy.position.set(0, AXIS_Y + 0.1, 0.12);
  group.add(canopy);

  // Empennage en V
  const tailGeo = new THREE.BoxGeometry(0.02, 0.18, 0.14);
  for (const s of [-1, 1]) {
    const fin = mesh(tailGeo, MAT.body);
    fin.position.set(s * 0.06, AXIS_Y + 0.15, -0.48);
    fin.rotation.z = -s * 0.45; // chaque dérive penche vers l'extérieur
    group.add(fin);
  }

  // --- 4 bras + rotors carénés horizontaux
  const armGeo = new THREE.BoxGeometry(ROTOR_X, 0.035, 0.06);
  const ductGeo = new THREE.TorusGeometry(DUCT_R, DUCT_TUBE, 4, 16);
  const diskGeo = new THREE.CircleGeometry(DUCT_R - DUCT_TUBE, 16);
  const hubGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6);
  const lightGeo = new THREE.IcosahedronGeometry(0.025, 0);
  const rotorY = AXIS_Y + 0.04;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * ROTOR_X;
      const z = sz * ROTOR_Z;

      const arm = mesh(armGeo, MAT.body); // part de l'intérieur du fuselage jusqu'au moyeu
      arm.position.set(x / 2, rotorY - 0.02, z);
      group.add(arm);

      const duct = mesh(ductGeo, MAT.duct);
      duct.rotation.x = Math.PI / 2; // anneau à plat
      duct.position.set(x, rotorY, z);
      group.add(duct);

      const disk = mesh(diskGeo, MAT.rotor, false);
      disk.rotation.x = -Math.PI / 2;
      disk.position.set(x, rotorY, z);
      group.add(disk);

      const hub = mesh(hubGeo, MAT.duct);
      hub.position.set(x, rotorY, z);
      group.add(hub);

      const light = mesh(lightGeo, MAT.light, false); // feu sur le bord extérieur du carénage
      light.position.set(x + sx * (DUCT_R + DUCT_TUBE), rotorY, z);
      group.add(light);
    }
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
