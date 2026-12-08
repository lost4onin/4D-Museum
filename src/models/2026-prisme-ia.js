/**
 * 2026 — Prisme, le détecteur de vérité (l'œuvre de l'équipe)
 *
 * Un prisme de verre triangulaire, tourné vers le visiteur, dans un anneau de visée d'or à quatre repères. Sous lui,
 * une page d'or inclinée : l'information à examiner. Un faisceau blanc monte de la page dans le prisme, qui le sépare
 * en trois rayons : blanc, glace et or (voir PRISM_BEAMS ; la scène les dessine en lumière douce).
 *
 * Contrat : createModel() → THREE.Group, ~2,0 × 2,0 × 0,6, base à Y = 0, avant vers +Z, < 1 500 triangles.
 */
import * as THREE from 'three';
import { KIT, done, put } from './item-kit.js';

/** Centre du prisme (unités du modèle). */
export const PRISM_CENTRE = [0, 1.12, 0];
const SIDE = 0.78;
const DEPTH = 0.5;
const RING = 0.82;

/**
 * Les faisceaux, en unités du modèle : l'entrant (blanc, de la page au prisme) puis les trois sortants.
 * Chacun : { from, to, color, width }.
 */
export const PRISM_BEAMS = [
  { from: [-0.86, 0.36, 0.02], to: [-0.2, 1.08, 0.02], color: '#FFFFFF', width: 0.07 },
  { from: [0.2, 1.14, 0.02], to: [1.05, 1.62, 0.02], color: '#FFFFFF', width: 0.06 },
  { from: [0.2, 1.12, 0.02], to: [1.1, 1.36, 0.02], color: '#9ED8EE', width: 0.06 },
  { from: [0.2, 1.1, 0.02], to: [1.08, 1.08, 0.02], color: '#FFB547', width: 0.06 },
];

/** Le corps du prisme : un triangle équilatéral extrudé, aux arêtes adoucies. */
export function prismGeometry() {
  const r = SIDE / Math.sqrt(3);
  const s = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: DEPTH,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 2,
    curveSegments: 1,
  });
  g.translate(0, 0, -DEPTH / 2);
  g.computeVertexNormals();
  return g;
}

export function createModel() {
  const group = new THREE.Group();

  // Le prisme (verre) : la scène lui donne une vraie transmission
  const prism = put(group, prismGeometry(), KIT.ice, { p: PRISM_CENTRE });
  prism.name = 'prism';

  // L'anneau de visée et ses quatre repères
  put(group, new THREE.TorusGeometry(RING, 0.026, 5, 56), KIT.gold, { p: PRISM_CENTRE });
  const tick = new THREE.BoxGeometry(0.035, 0.16, 0.05);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    put(group, tick, KIT.gold, {
      p: [PRISM_CENTRE[0] + Math.cos(a) * RING, PRISM_CENTRE[1] + Math.sin(a) * RING, 0],
      r: [0, 0, a - Math.PI / 2],
    });
  }

  // La page d'or, inclinée, d'où monte le faisceau
  const page = new THREE.Group();
  page.position.set(-0.86, 0.3, 0.05);
  page.rotation.set(0.95, 0, -0.35);
  group.add(page);
  put(page, new THREE.BoxGeometry(0.5, 0.64, 0.016), KIT.gold);
  const line = new THREE.BoxGeometry(0.34, 0.022, 0.008);
  for (let i = 0; i < 5; i++) put(page, line, KIT.porcelain, { p: [i === 4 ? -0.06 : 0, 0.2 - i * 0.09, 0.012], s: [i === 4 ? 0.6 : 1, 1, 1] });

  return done(group);
}
