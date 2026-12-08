/**
 * Kit commun des 16 modèles : quatre matières partagées (porcelaine, feuille d'or, verre de glace, laque marine) et
 * un signal lumineux. Chaque matière porte son rôle dans `userData.role` : le musée fusionne les pièces par rôle et
 * leur applique ses matières de scène (voir src/museum/modelItem.ts).
 *
 * Contrat des modèles : createModel() → THREE.Group, statique, ~2 unités, centré en X/Z, base à Y = 0,
 * avant vers +Z, moins de 1 500 triangles, sans socle (l'objet flotte au-dessus de sa colonne).
 */
import * as THREE from 'three';

const tagged = (role, material) => {
  material.userData.role = role;
  return material;
};

export const KIT = {
  porcelain: tagged('porcelain', new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: 0.35 })),
  gold: tagged('gold', new THREE.MeshStandardMaterial({ color: 0xe8b04a, metalness: 1, roughness: 0.28 })),
  ice: tagged('ice', new THREE.MeshStandardMaterial({ color: 0xcfeffa, roughness: 0.05, transparent: true, opacity: 0.45 })),
  lacquer: tagged('lacquer', new THREE.MeshStandardMaterial({ color: 0x0b1433, roughness: 0.25 })),
};

const glows = new Map();

/** Une lumière propre (blanc chaud, glace, cramoisi…) : ne dépend pas de l'éclairage. */
export function glow(color) {
  let m = glows.get(color);
  if (!m) {
    m = tagged('glow', new THREE.MeshBasicMaterial({ color }));
    glows.set(color, m);
  }
  return m;
}

/** Ajoute une pièce à `parent` : position p, rotation r (radians), échelle s (nombre ou [x, y, z]). */
export function put(parent, geometry, material, { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(p[0], p[1], p[2]);
  mesh.rotation.set(r[0], r[1], r[2]);
  if (Array.isArray(s)) mesh.scale.set(s[0], s[1], s[2]);
  else mesh.scale.setScalar(s);
  parent.add(mesh);
  return mesh;
}

/** Rectangle aux coins arrondis, extrudé sur `depth` (centré), avec un léger biseau. */
export function roundedSlab(width, height, depth, radius, bevel = 0.01) {
  const w = width / 2 - bevel;
  const h = height / 2 - bevel;
  const r = Math.min(radius, w, h);
  const s = new THREE.Shape();
  s.moveTo(-w + r, -h);
  s.lineTo(w - r, -h);
  s.quadraticCurveTo(w, -h, w, -h + r);
  s.lineTo(w, h - r);
  s.quadraticCurveTo(w, h, w - r, h);
  s.lineTo(-w + r, h);
  s.quadraticCurveTo(-w, h, -w, h - r);
  s.lineTo(-w, -h + r);
  s.quadraticCurveTo(-w, -h, -w + r, -h);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: depth - 2 * bevel,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 1,
    curveSegments: 3,
  });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return g;
}

/** Colore une géométrie par un dégradé vertical (pour les lumières : bas → haut). */
export function verticalGradient(geometry, bottom, top) {
  const a = new THREE.Color(bottom);
  const b = new THREE.Color(top);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - min.y) / Math.max(1e-6, max.y - min.y);
    c.copy(a).lerp(b, t);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Fige les matrices de toutes les pièces : le modèle est statique. */
export function done(group) {
  group.traverse((o) => {
    if (o !== group) {
      o.updateMatrix();
      o.matrixAutoUpdate = false;
    }
  });
  return group;
}
