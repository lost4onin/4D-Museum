import { useEffect, type RefObject } from 'react';
import { emit } from '@/lib/events';
import { spinStore } from './stores';

/** Radians of turn per pixel dragged across the vitrine. */
export const DRAG_RAD_PER_PX = 0.012;

/**
 * Counts how far a work has been turned (both ways add up) and reports `exhibit.spun` once, when it passes a full
 * turn, so the « Tour sur soi-même » achievement can unlock. One tracker per open vitrine.
 */
export function createSpinTracker(id: string | undefined, report: (id: string, turns: number) => void = (i, t) => emit({ type: 'exhibit.spun', id: i, turns: t })) {
  let total = 0;
  let sent = false;
  return {
    add(deltaRad: number) {
      if (!id || sent) return;
      total += Math.abs(deltaRad);
      if (total >= 2 * Math.PI) {
        sent = true;
        report(id, total / (2 * Math.PI));
      }
    },
    get total() {
      return total;
    },
  };
}

let tracker = createSpinTracker(undefined);
/** Starts a fresh count for the work now in the vitrine. */
export const resetSpinTracking = (id: string | undefined) => {
  tracker = createSpinTracker(id);
};
/** Adds a turn made by the keyboard buttons of the panel. */
export const addSpin = (deltaRad: number) => tracker.add(deltaRad);

/** Dragging across the vitrine turns the item resting in it; the turn resets each time a panel opens. */
export function useVitrineDrag(ref: RefObject<HTMLElement | null>, active: boolean, id?: string) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    spinStore.set(0);
    resetSpinTracking(id);
    let lastX: number | null = null;
    const down = (e: PointerEvent) => {
      lastX = e.clientX;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (lastX === null) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const delta = dx * DRAG_RAD_PER_PX;
      spinStore.set((s) => s + delta);
      addSpin(delta);
    };
    const up = () => {
      lastX = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [ref, active, id]);
}
