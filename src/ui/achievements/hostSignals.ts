import type { AchievementEvent } from '@/lib/achievements/types';

export const IDLE_MS = 60_000;
export const KEY_ACTIONS_NEEDED = 5;
/** Just past the entrance, the walk is « back at 2006 ». */
export const START_MARGIN = 0.02;
export const END_FROM = 0.985;
/** The end only counts for a visitor who walked: this much progress by ordinary scrolling (jumps in the address bar don't count)... */
export const WALKED_P = 0.3;
/** ...a single scroll event moving more than this is a jump, not a walk... */
export const JUMP_P = 0.15;
/** ...or this many different works passed by the camera (a travel passes them too). */
export const WORKS_PASSED = 3;

export interface SceneThresholds {
  scroll: { dropEnd: number };
  drop: { fadeFrom: number };
}

export interface HostOptions {
  feed: (event: AchievementEvent) => void;
  progress: () => number;
  subscribeScroll: (listener: () => void) => () => void;
  scene: SceneThresholds;
  /** Idling only counts on the museum home page. */
  onHome?: () => boolean;
  doc?: Document;
  idleMs?: number;
  /** Calls the listener with the year of each work the camera passes. */
  subscribeWalked?: (listener: (year: number) => void) => () => void;
}

/**
 * Facts the museum does not announce by itself: crossing the entrance, reaching the end, coming back to the start,
 * using only the keyboard, and standing still at the entrance. Returns the cleanup.
 */
export function startHostSignals(options: HostOptions): () => void {
  const { feed, scene } = options;
  const doc = options.doc ?? document;
  const idleMs = options.idleMs ?? IDLE_MS;
  const sent = new Set<string>();
  let reachedEnd = false;
  let pointerUsed = false;
  let keyActions = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let lastP = options.progress();
  let walkedP = 0;
  const passed = new Set<number>();
  const hasWalked = () => walkedP >= WALKED_P || passed.size >= WORKS_PASSED;

  const once = (event: AchievementEvent) => {
    if (sent.has(event.type)) return;
    sent.add(event.type);
    feed(event);
  };

  const onScroll = () => {
    const p = options.progress();
    const step = Math.abs(p - lastP);
    if (step <= JUMP_P) walkedP += step;
    lastP = p;
    if (p >= scene.scroll.dropEnd) once({ type: 'entrance.crossed' });
    if (p >= END_FROM) {
      if (hasWalked()) {
        reachedEnd = true;
        once({ type: 'scroll.end' });
      }
    } else if (reachedEnd && p <= scene.scroll.dropEnd + START_MARGIN) {
      once({ type: 'scroll.start' });
    }
  };

  const atEntrance = () => (options.onHome?.() ?? true) && options.progress() < scene.drop.fadeFrom && !sent.has('entrance.idled');
  const armIdle = () => {
    clearTimeout(idleTimer);
    if (!atEntrance()) return;
    idleTimer = setTimeout(() => {
      if (atEntrance()) once({ type: 'entrance.idled' });
    }, idleMs);
  };

  const onPointer = () => {
    pointerUsed = true;
    armIdle();
  };
  const onKey = (e: KeyboardEvent) => {
    if (!pointerUsed && (e.key === 'Tab' || e.key === 'Enter' || e.key === ' ')) {
      keyActions += 1;
      if (keyActions >= KEY_ACTIONS_NEEDED) once({ type: 'keyboard.used' });
    }
    armIdle();
  };

  const offScroll = options.subscribeScroll(() => {
    onScroll();
    armIdle();
  });
  // A visitor who arrived by a jump gets the end once enough works have gone by.
  const offWalked = options.subscribeWalked?.((year) => {
    passed.add(year);
    onScroll();
  });
  doc.addEventListener('pointerdown', onPointer);
  doc.addEventListener('pointermove', armIdle, { passive: true });
  doc.addEventListener('wheel', armIdle, { passive: true });
  doc.addEventListener('keydown', onKey);
  onScroll();
  armIdle();

  return () => {
    clearTimeout(idleTimer);
    offScroll();
    offWalked?.();
    doc.removeEventListener('pointerdown', onPointer);
    doc.removeEventListener('pointermove', armIdle);
    doc.removeEventListener('wheel', armIdle);
    doc.removeEventListener('keydown', onKey);
  };
}
