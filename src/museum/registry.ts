import type * as THREE from 'three';

/** World objects of each floating item, by exhibit id: the click flight reads their positions. */
export const itemRefs = new Map<string, THREE.Object3D>();
