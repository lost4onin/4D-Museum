import type * as THREE from 'three';

/** World objects of each floating item, by exhibit id: the click flight reads their positions. */
export const itemRefs = new Map<string, THREE.Object3D>();

/** The main scene's camera: the flight layer copies it so the flying item lines up with its column. */
export const sceneRefs: { camera: THREE.PerspectiveCamera | null } = { camera: null };
