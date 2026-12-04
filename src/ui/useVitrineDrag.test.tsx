import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { spinStore } from './stores';
import { DRAG_RAD_PER_PX, useVitrineDrag } from './useVitrineDrag';

const pointer = (el: HTMLElement, type: string, clientX: number) => {
  const e = new MouseEvent(type, { clientX, bubbles: true }) as MouseEvent & { pointerId: number };
  Object.defineProperty(e, 'pointerId', { value: 1 });
  el.dispatchEvent(e);
};

afterEach(() => spinStore.set(0));

describe('useVitrineDrag', () => {
  it('turns the item by the distance dragged, and starts from zero each time a panel opens', () => {
    spinStore.set(3);
    const el = document.createElement('div');
    renderHook(() => useVitrineDrag({ current: el }, true));
    expect(spinStore.get()).toBe(0);
    pointer(el, 'pointerdown', 100);
    pointer(el, 'pointermove', 150);
    expect(spinStore.get()).toBeCloseTo(50 * DRAG_RAD_PER_PX);
    pointer(el, 'pointerup', 150);
    pointer(el, 'pointermove', 300);
    expect(spinStore.get()).toBeCloseTo(50 * DRAG_RAD_PER_PX);
  });

  it('does nothing while no panel is open, and stops listening when it closes', () => {
    const el = document.createElement('div');
    const { rerender, unmount } = renderHook(({ active }) => useVitrineDrag({ current: el }, active), { initialProps: { active: false } });
    pointer(el, 'pointerdown', 0);
    pointer(el, 'pointermove', 80);
    expect(spinStore.get()).toBe(0);
    rerender({ active: true });
    unmount();
    pointer(el, 'pointerdown', 0);
    pointer(el, 'pointermove', 80);
    expect(spinStore.get()).toBe(0);
  });
});
