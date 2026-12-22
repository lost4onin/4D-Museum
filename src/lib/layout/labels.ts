/**
 * Layout of the exhibit labels over the scene, in CSS pixels. Pure: the label layer feeds it projected anchors and
 * measured sizes every frame. Nearer labels win; a label that can't find a free spot inside the safe area is dropped,
 * so labels never overlap, never clip and never sit under the HUD.
 */

export interface LabelCandidate {
  id: string;
  /** Screen position of the anchor (the point above the item the stem points to). */
  x: number;
  y: number;
  /** Distance from the camera: nearer labels are placed first. */
  depth: number;
  side: -1 | 0 | 1;
  w: number;
  h: number;
}

export interface SafeArea {
  width: number;
  height: number;
  /** Reserved at the top (the HUD row) and bottom (timeline, pass), in px. */
  top: number;
  bottom: number;
  /** Distance kept from the left and right edges. */
  margin: number;
}

export interface LabelOptions {
  maxCount: number;
  maxPerSide: number;
  /** Space between the anchor and the label, and between two labels. */
  gap: number;
  /** Anchors closer than this share of the width to a side edge get no label (their item is mostly off screen). */
  edge: number;
  /** A label that can't sit within this many px of where it wants to (above its item) is dropped, not moved aside. */
  maxShift: number;
}

export interface PlacedLabel {
  id: string;
  left: number;
  top: number;
  w: number;
  h: number;
  /** Stem from the label's bottom edge down to the anchor: x within the label, and length (0 = no stem). */
  stemX: number;
  stem: number;
}

export const DESKTOP_LABELS: LabelOptions = { maxCount: 6, maxPerSide: 3, gap: 14, edge: 0.04, maxShift: Infinity };
export const PHONE_LABELS: LabelOptions = { maxCount: 2, maxPerSide: 1, gap: 26, edge: 0.14, maxShift: 20 };

/** Phones and narrow windows get at most two labels (the nearest per side). */
export function labelOptionsFor(width: number, coarse: boolean): LabelOptions {
  return width < 640 || (coarse && width < 900) ? PHONE_LABELS : DESKTOP_LABELS;
}

/** The safe area for a viewport: 16 px from the sides, below the HUD row, above the timeline. */
export function safeAreaFor(width: number, height: number): SafeArea {
  return { width, height, top: width < 640 ? 84 : 92, bottom: width < 640 ? 120 : 110, margin: 16 };
}

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? lo : Math.min(hi, Math.max(lo, v)));

/** Nearest first; anchors on screen only; at most `maxPerSide` per side and `maxCount` in all. */
export function selectLabels(candidates: readonly LabelCandidate[], area: SafeArea, opts: LabelOptions): LabelCandidate[] {
  const perSide = new Map<number, number>();
  const out: LabelCandidate[] = [];
  const sorted = [...candidates].sort((a, b) => a.depth - b.depth || a.id.localeCompare(b.id));
  for (const c of sorted) {
    if (out.length >= opts.maxCount) break;
    // Anchors too close to a side edge would put the label against the edge with its item cut off.
    const edge = area.width * opts.edge;
    if (c.x < edge || c.x > area.width - edge || c.y < 0 || c.y > area.height) continue;
    const n = perSide.get(c.side) ?? 0;
    if (n >= opts.maxPerSide) continue;
    perSide.set(c.side, n + 1);
    out.push(c);
  }
  return out;
}

type Box = { left: number; top: number; w: number; h: number };

const overlaps = (a: Box, b: Box, gap: number) =>
  a.left < b.left + b.w + gap && b.left < a.left + a.w + gap && a.top < b.top + b.h + gap && b.top < a.top + a.h + gap;

function inside(b: Box, area: SafeArea) {
  return (
    b.left >= area.margin - 0.5 &&
    b.left + b.w <= area.width - area.margin + 0.5 &&
    b.top >= area.top - 0.5 &&
    b.top + b.h <= area.height - area.bottom + 0.5
  );
}

/** The free spot for a w × h label nearest to where it wants to be, or null when none fits. */
function freeSpot(want: { left: number; top: number }, w: number, h: number, placed: readonly Box[], area: SafeArea, gap: number) {
  const tops = [want.top, ...placed.flatMap((p) => [p.top + p.h + gap, p.top - h - gap])];
  const lefts = [want.left, ...placed.flatMap((p) => [p.left + p.w + gap, p.left - w - gap])];
  let best: Box | null = null;
  let bestCost = Infinity;
  for (const top of tops) {
    for (const left of lefts) {
      const b = { left, top, w, h };
      const cost = Math.abs(left - want.left) + 1.5 * Math.abs(top - want.top);
      if (cost >= bestCost || !inside(b, area) || placed.some((p) => overlaps(b, p, gap / 2))) continue;
      best = b;
      bestCost = cost;
    }
  }
  return best;
}

/** Places the selected labels: above their anchor if possible, else the nearest free spot; drops what can't fit. */
export function layoutLabels(candidates: readonly LabelCandidate[], area: SafeArea, opts: LabelOptions): PlacedLabel[] {
  return layoutSelected(selectLabels(candidates, area, opts), area, opts);
}

/** `layoutLabels` for candidates that `selectLabels` has already chosen (saves a second sort every frame). */
export function layoutSelected(selected: readonly LabelCandidate[], area: SafeArea, opts: LabelOptions): PlacedLabel[] {
  const placed: PlacedLabel[] = [];
  const maxW = area.width - 2 * area.margin;
  for (const c of selected) {
    const w = Math.min(c.w, maxW);
    const h = c.h;
    const want = {
      left: clamp(c.x - w / 2, area.margin, area.width - area.margin - w),
      top: clamp(c.y - opts.gap - h, area.top, area.height - area.bottom - h),
    };
    const best = freeSpot(want, w, h, placed, area, opts.gap);
    if (!best || Math.abs(best.top - (c.y - opts.gap - h)) > opts.maxShift) continue;
    const bottom = best.top + best.h;
    const reaches = c.x >= best.left && c.x <= best.left + best.w;
    placed.push({
      id: c.id,
      ...best,
      stemX: clamp(c.x - best.left, 10, best.w - 10),
      stem: reaches && c.y > bottom ? Math.min(c.y - bottom, 120) : 0,
    });
  }
  return placed;
}
