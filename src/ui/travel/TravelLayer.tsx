'use client';

import { useEffect, useRef, useState } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { emit } from '@/lib/events';
import { useStore } from '../stores';
import { frameAt, hudYearStore, skipTravel, swapScroll, travelStore, type ActiveTravel } from './travelStore';

/** Keys that would scroll the page: during a travel they only skip it. */
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Spacebar']);

function finish(tr: ActiveTravel, onArrive: (id: string) => void) {
  swapScroll(tr);
  travelStore.set(null);
  hudYearStore.set(null);
  emit({ type: 'travel.done', id: tr.id });
  onArrive(tr.id);
}

/** One frame: the light, the HUD year, the scroll swap; returns false once the travel has ended. */
function step(veil: HTMLDivElement | null, onArrive: (id: string) => void): boolean {
  const tr = travelStore.get();
  if (!tr) return false;
  const f = frameAt(tr, performance.now());
  if (veil) veil.style.opacity = f.overlay.toFixed(3);
  if (f.swap && !tr.swapped) travelStore.set(swapScroll(tr));
  if (tr.plan.countsYears) hudYearStore.set(Math.round(tr.fromYear + (tr.toYear - tr.fromYear) * f.yearT));
  if (!f.done) return true;
  if (veil) veil.style.opacity = '0';
  finish(tr, onArrive);
  return false;
}

/** Any wheel, key, touch or click after the travel started ends it at once. */
function useSkipOnInput(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const fresh = (e: Event) => {
      const tr = travelStore.get();
      return tr !== null && e.timeStamp > tr.startedAt + 30;
    };
    const onWheel = (e: WheelEvent) => {
      if (!fresh(e)) return;
      e.preventDefault();
      skipTravel();
    };
    const onKey = (e: KeyboardEvent) => {
      if (!fresh(e)) return;
      if (SCROLL_KEYS.has(e.key)) e.preventDefault();
      skipTravel();
    };
    const onPointer = (e: Event) => {
      if (fresh(e)) skipTravel();
    };
    const opts = { capture: true, passive: false } as const;
    window.addEventListener('wheel', onWheel, opts);
    window.addEventListener('keydown', onKey, opts);
    window.addEventListener('touchstart', onPointer, { capture: true, passive: true });
    window.addEventListener('pointerdown', onPointer, { capture: true, passive: true });
    return () => {
      window.removeEventListener('wheel', onWheel, opts);
      window.removeEventListener('keydown', onKey, opts);
      window.removeEventListener('touchstart', onPointer, { capture: true });
      window.removeEventListener('pointerdown', onPointer, { capture: true });
    };
  }, [active]);
}

/**
 * Runs the travel under way: the veil of light (quartz, or navy out of the dark arrival), the HUD's counting year, the
 * scroll swap under full light, skipping on any input, and the cartel on arrival. Screen readers hear where it goes.
 */
export function TravelLayer({ onArrive }: Readonly<{ onArrive: (id: string) => void }>) {
  const tr = useStore(travelStore);
  const veil = useRef<HTMLDivElement>(null);
  const arrive = useRef(onArrive);
  const [said, setSaid] = useState('');
  const key = tr ? tr.startedAt : null;
  const tint = tr?.plan.tint ?? 'quartz';

  useEffect(() => {
    arrive.current = onArrive;
  }, [onArrive]);

  useEffect(() => {
    if (key === null) return;
    const current = travelStore.get();
    const work = EXHIBITS.find((e) => e.id === current?.id);
    if (work) setSaid(`Voyage vers « ${work.title} », ${work.year}.`);
    let raf = 0;
    const tick = () => {
      if (step(veil.current, arrive.current)) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key]);

  useSkipOnInput(key !== null);

  return (
    <>
      <div ref={veil} className={`travel-veil travel-veil--${tint}`} aria-hidden="true" data-testid="travel-veil" />
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {said}
      </p>
    </>
  );
}
