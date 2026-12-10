import { EXHIBITS } from '@/content/exhibits';
import { emit } from '@/lib/events';
import { isFinal, layoutExhibits } from '@/lib/layout/exhibits';
import { SCENE } from '@/lib/scene/config';
import { cameraD, progressForD } from '@/lib/scroll/scroll';
import { createStore } from '@/lib/store';
import { readingYear, type YearAnchor } from '@/lib/travel/timeline';
import { flashes, planTravel, skipFrame, travelFrame, type TravelFrame, type TravelPlan } from '@/lib/travel/travel';
import { reducedMotion, scrollStore, viewportStore } from '../stores';

/** Metres between the camera and a work reached by a travel: close enough for its label to show. */
export const STOP_M = 7;

/** The camera's distance along the road, written every frame by the camera rig. */
export const cameraStore = createStore<{ d: number } | null>(null);

/** The year the HUD counts through during a voyage (null: the HUD follows the camera). */
export const hudYearStore = createStore<number | null>(null);

export interface ActiveTravel {
  id: string;
  plan: TravelPlan;
  startedAt: number;
  fromYear: number;
  toYear: number;
  /** Set once the scroll has been moved to the destination. */
  swapped: boolean;
  skippedAt: number | null;
  skipFrom: TravelFrame | null;
}

/** The travel under way, if any: the camera rig and the light overlay read its frame. */
export const travelStore = createStore<ActiveTravel | null>(null);

let lastFlashAt = Number.NEGATIVE_INFINITY;

/** Works on the road in layout order, with the final work closing it. */
export const PLACED = layoutExhibits(EXHIBITS);

/** Year anchors of the side works (the final work closes the road; it isn't a step in time). */
export const ANCHORS: YearAnchor[] = PLACED.filter((p) => !isFinal(p.exhibit)).map((p) => ({ d: p.d, year: p.exhibit.year }));

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

/** The camera's current distance: from the rig when the scene runs, otherwise from the scroll. */
export function currentCameraD(): number {
  return cameraStore.get()?.d ?? cameraD(scrollStore.get().p, viewportStore.get().hinge);
}

/** Where the camera stops for a work: STOP_M before it, and at the end of the walk for the final work. */
export function stopFor(id: string): number | null {
  const placed = PLACED.find((p) => p.exhibit.id === id);
  if (!placed) return null;
  const end = SCENE.scroll.walkEndD;
  return isFinal(placed.exhibit) ? end : Math.min(end, placed.d - STOP_M);
}

/** The frame of a travel at time `now` (performance.now()). */
export function frameAt(tr: ActiveTravel, now: number): TravelFrame {
  if (tr.skippedAt !== null && tr.skipFrom) return skipFrame(tr.skipFrom, now - tr.skippedAt);
  return travelFrame(tr.plan, now - tr.startedAt);
}

/** Moves the native scroll (the source of truth) to the travel's destination, once. */
export function swapScroll(tr: ActiveTravel): ActiveTravel {
  if (tr.swapped) return tr;
  const p = progressForD(tr.plan.toD, viewportStore.get().hinge);
  window.scrollTo({ top: p * maxScroll(), behavior: 'auto' });
  return { ...tr, swapped: true };
}

/** Ends a travel at once (any input): the camera is released, the light clears in 200 ms. */
export function skipTravel(now: number = performance.now()) {
  const tr = travelStore.get();
  if (!tr || tr.skippedAt !== null) return;
  const at = frameAt(tr, now);
  travelStore.set({ ...swapScroll(tr), skippedAt: now, skipFrom: at });
}

/** Drops the travel under way without opening anything (a new travel replaces it). */
function abandonTravel() {
  const tr = travelStore.get();
  if (!tr) return;
  swapScroll(tr);
  travelStore.set(null);
  hudYearStore.set(null);
}

/**
 * Travels to a work: a spring glide for a short jump, a « voyage » through the light for a long one, a cross-fade with
 * reduced motion. The travel layer runs it and opens the cartel on arrival.
 */
export function startTravel(id: string, now: number = performance.now()): ActiveTravel | null {
  const toD = stopFor(id);
  if (toD === null) return null;
  abandonTravel();
  const fromD = currentCameraD();
  const finalWork = PLACED.find((p) => isFinal(p.exhibit))?.exhibit.id === id;
  const dark = scrollStore.get().p >= SCENE.scroll.walkEnd || finalWork;
  const plan = planTravel(fromD, toD, { reduced: reducedMotion(), sinceFlashMs: now - lastFlashAt, dark });
  if (flashes(plan)) lastFlashAt = now;
  const tr: ActiveTravel = {
    id,
    plan,
    startedAt: now,
    fromYear: readingYear(fromD, ANCHORS),
    toYear: readingYear(toD, ANCHORS),
    swapped: false,
    skippedAt: null,
    skipFrom: null,
  };
  travelStore.set(tr);
  emit({ type: 'travel.started', from: nearestWork(fromD), to: id });
  return tr;
}

/** The work just ahead of a camera distance (« entree » before the first one): the travel's origin. */
export function nearestWork(d: number): string {
  const first = PLACED[0];
  if (!first || d < first.d - STOP_M - 1) return 'entree';
  return (PLACED.find((p) => p.d >= d + STOP_M - 1) ?? PLACED.at(-1) ?? first).exhibit.id;
}

/** Forgets the 3 s no-repeat window (tests). */
export function resetTravel() {
  lastFlashAt = Number.NEGATIVE_INFINITY;
  travelStore.set(null);
  hudYearStore.set(null);
  cameraStore.set(null);
}
