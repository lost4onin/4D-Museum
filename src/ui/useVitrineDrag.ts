import { useEffect, type RefObject } from 'react';
import { spinStore } from './stores';

/** Radians of turn per pixel dragged across the vitrine. */
export const DRAG_RAD_PER_PX = 0.012;

/** Dragging across the vitrine turns the item resting in it; the turn resets each time a panel opens. */
export function useVitrineDrag(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    spinStore.set(0);
    let lastX: number | null = null;
    const down = (e: PointerEvent) => {
      lastX = e.clientX;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (lastX === null) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      spinStore.set((s) => s + dx * DRAG_RAD_PER_PX);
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
  }, [ref, active]);
}
