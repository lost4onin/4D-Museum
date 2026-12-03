import * as THREE from 'three';
import { SCENE } from '@/lib/scene/config';

/** Keeps everything above the quartz: columns and items rising out of the ground are cut at the floor. */
export const FLOOR_CLIP = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -SCENE.floorY)];

export const marble = (opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color: '#EEECE7',
    roughness: 0.38,
    metalness: 0,
    clippingPlanes: FLOOR_CLIP,
    transparent: opacity < 1,
    opacity,
  });

export const gold = (opacity = 1) =>
  new THREE.MeshStandardMaterial({
    color: SCENE.gold,
    emissive: '#6B3F00',
    emissiveIntensity: 0.4,
    metalness: 0.35,
    roughness: 0.3,
    clippingPlanes: FLOOR_CLIP,
    transparent: opacity < 1,
    opacity,
  });

export const ice = (opacity = 0.85) =>
  new THREE.MeshStandardMaterial({
    color: '#9ED8EE',
    emissive: '#2F4C8F',
    emissiveIntensity: 0.25,
    roughness: 0.05,
    metalness: 0.1,
    flatShading: true,
    clippingPlanes: FLOOR_CLIP,
    transparent: true,
    opacity,
  });

export const glowing = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    clippingPlanes: FLOOR_CLIP,
    transparent: true,
    opacity,
    toneMapped: false,
  });
