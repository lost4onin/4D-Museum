/**
 * 2020 — Vaccins à ARNm
 *
 * Une gélule médicale inclinée à 30°, posée sur un petit socle : moitié basse
 * opaque bleu médical, moitié haute translucide (opacity 0.45), avec une bague
 * blanche à la jonction. Dans la partie translucide : un brin d'ARN doré ondulé
 * (TubeGeometry sinusoïdal) et un petit bouclier hexagonal (l'immunité).
 *
 * Contrat : createModel() → THREE.Group, statique, ~1,05 × 1,46 × 0,92 unités,
 * centré en X/Z, base à Y = 0, avant orienté vers +Z (la gélule penche vers
 * +X dans le plan XY, son contenu est tourné vers +Z).
 *
 * Budget triangles (calculé à partir des paramètres des géométries) :
 *   2 demi-gélules (lathe 7 points × 12 segments)   288
 *   disque de fermeture (cercle 12 segments)          12
 *   bague de jonction (tore 4 × 18)                  144
 *   brin d'ARN (tube 40 × 5)                         400
 *   bouclier + emblème (2 prismes hexagonaux)         48
 *   socle (cylindre 16 segments)                      64
 *   TOTAL                                            956  (< 1 500)
 */
import * as THREE from 'three';

// --- Palette : créée une seule fois, partagée par toutes les pièces et toutes les instances
const MAT = {
  socle: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6, flatShading: true }),
  shellBlue: new THREE.MeshStandardMaterial({ color: 0x2b7bd6, roughness: 0.3, metalness: 0.1 }),
  innerBlue: new THREE.MeshStandardMaterial({ color: 0x1e4f8f, roughness: 0.5 }),
  shellGlass: new THREE.MeshStandardMaterial({
    color: 0xdbeafe, roughness: 0.1, metalness: 0,
    transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide,
  }),
  seam: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.3, flatShading: true }),
  rna: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.5, metalness: 0.6, roughness: 0.3 }),
  shield: new THREE.MeshStandardMaterial({ color: 0x14b8a6, emissive: 0x0f766e, emissiveIntensity: 0.3, roughness: 0.4, flatShading: true }),
  emblem: new THREE.MeshStandardMaterial({ color: 0xf0fdfa, emissive: 0xccfbf1, emissiveIntensity: 0.4, roughness: 0.4, flatShading: true }),
};

// --- Dimensions
const SOCLE_H = 0.08;
const R = 0.3;         // rayon de la gélule
const HALF_L = 0.45;   // demi-longueur de la partie cylindrique
const TILT = Math.PI / 6; // 30°
const ARC_STEPS = 5;   // segments de chaque dôme
const LATHE_SEGMENTS = 12;

function mesh(geometry, material, castShadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/** Profil d'une demi-gélule (rayon, hauteur), ordonné de bas en haut pour des faces vers l'extérieur. */
function halfCapsuleProfile(upper) {
  const pts = [];
  if (upper) {
    pts.push(new THREE.Vector2(R, 0));
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = (i / ARC_STEPS) * (Math.PI / 2);
      pts.push(new THREE.Vector2(R * Math.cos(a), HALF_L + R * Math.sin(a)));
    }
  } else {
    for (let i = 0; i <= ARC_STEPS; i++) {
      const a = -Math.PI / 2 + (i / ARC_STEPS) * (Math.PI / 2);
      pts.push(new THREE.Vector2(R * Math.cos(a), -HALF_L + R * Math.sin(a)));
    }
    pts.push(new THREE.Vector2(R, 0));
  }
  return pts;
}

/** Brin d'ARN : sinusoïde le long de l'axe de la gélule, dans la moitié haute. */
class RnaCurve extends THREE.Curve {
  getPoint(t, target = new THREE.Vector3()) {
    const w = t * Math.PI * 2 * 2.5; // 2,5 ondulations
    return target.set(0.1 * Math.sin(w), 0.06 + 0.56 * t, -0.06 + 0.03 * Math.cos(w));
  }
}

export function createModel() {
  const group = new THREE.Group();

  // --- Socle (base exactement à y = 0)
  const socle = mesh(new THREE.CylinderGeometry(0.4, 0.46, SOCLE_H, 16), MAT.socle);
  socle.position.y = SOCLE_H / 2;
  group.add(socle);

  // --- Gélule : repère local avec l'axe en Y et le centre à l'origine, puis inclinée de 30°
  const capsule = new THREE.Group();
  capsule.rotation.z = -TILT; // le haut penche vers +X
  // Le point le plus bas (dôme inférieur) touche le socle ; −0,005 compense la facette du dôme
  capsule.position.y = SOCLE_H + HALF_L * Math.cos(TILT) + R - 0.005;
  group.add(capsule);

  // Moitié basse opaque + disque qui la ferme (on ne voit pas son intérieur à travers le verre)
  capsule.add(mesh(new THREE.LatheGeometry(halfCapsuleProfile(false), LATHE_SEGMENTS), MAT.shellBlue));
  const lid = mesh(new THREE.CircleGeometry(R * 0.995, LATHE_SEGMENTS), MAT.innerBlue, false);
  lid.rotation.x = -Math.PI / 2;
  lid.position.y = 0.001;
  capsule.add(lid);

  // Bague blanche à la jonction
  const seam = mesh(new THREE.TorusGeometry(R + 0.004, 0.018, 4, 18), MAT.seam);
  seam.rotation.x = Math.PI / 2;
  capsule.add(seam);

  // Contenu, dessiné avant la coque translucide
  capsule.add(mesh(new THREE.TubeGeometry(new RnaCurve(), 40, 0.018, 5, false), MAT.rna));

  const shield = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 6), MAT.shield);
  shield.rotation.x = Math.PI / 2; // face hexagonale tournée vers +Z
  shield.position.set(0, 0.3, 0.1);
  capsule.add(shield);

  const emblem = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.012, 6), MAT.emblem, false);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, 0.3, 0.121);
  capsule.add(emblem);

  // Moitié haute translucide (ne projette pas d'ombre)
  capsule.add(mesh(new THREE.LatheGeometry(halfCapsuleProfile(true), LATHE_SEGMENTS), MAT.shellGlass, false));

  // --- Statique : on fige les matrices locales de toutes les pièces
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });

  return group;
}
