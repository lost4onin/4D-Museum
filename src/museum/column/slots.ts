import type { Exhibit } from '@/content/types';

/** Where each column stands this frame (world x, y of its base, z): written by the stands, drawn by the colonnade. */
export const columnSlots = new Map<string, { x: number; y: number; z: number }>();

/** A label's anchor this frame: written by the stands, laid out by the label layer. */
export interface LabelAnchor {
  exhibit: Exhibit;
  side: -1 | 0 | 1;
  /** World position of the point above the item where the label's stem ends. */
  x: number;
  y: number;
  z: number;
  /** Distance ahead of the camera along the road. */
  r: number;
  show: boolean;
}

export const labelAnchors = new Map<string, LabelAnchor>();
