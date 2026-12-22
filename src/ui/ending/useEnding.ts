'use client';

import { useEffect, useRef, useState } from 'react';
import { emit } from '@/lib/events';
import { scrollStore } from '../stores';
import { closeDialog, openDialog } from '../flow/dialogs';
import { visitedStore } from '../visited';
import { ENDING_DELAY_MS, ENDING_FROM_P, ENDING_REARM_P, shouldShowEnding, walkedAfter, WALK_NEEDED } from './ending';

export interface EndingSummary {
  ms: number;
  seen: number;
}

/**
 * Watches the scroll: after the visitor has stayed at the final item for a beat, asks for the closing card (once per
 * arrival) and reports `visit.ended`. `request()` brings the card back on demand (after the detector).
 */
export function useEnding(enabled: boolean, busy: boolean) {
  const [summary, setSummary] = useState<EndingSummary | null>(null);
  const started = useRef(0);
  const armed = useRef(true);
  const timer = useRef<number | undefined>(undefined);
  const walk = useRef({ prev: scrollStore.get().p, walked: 0 });
  useEffect(() => {
    started.current = Date.now();
  }, []);

  const show = useRef(() => {});
  useEffect(() => {
    show.current = () => {
      const next = { ms: Date.now() - started.current, seen: visitedStore.get().length };
      setSummary(next);
      openDialog('ending');
      emit({ type: 'visit.ended', ms: next.ms, seen: next.seen });
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      const { p } = scrollStore.get();
      walk.current.walked = walkedAfter(walk.current.walked, walk.current.prev, p);
      walk.current.prev = p;
      if (p < ENDING_REARM_P) armed.current = true;
      // A deep link or a jump to the end has not walked the museum: no closing card for it (the walk counts once earned).
      const earned = walk.current.walked >= WALK_NEEDED || visitedStore.get().length > 0;
      if (earned && shouldShowEnding(p, armed.current && timer.current === undefined, busy)) {
        timer.current = window.setTimeout(() => {
          timer.current = undefined;
          if (scrollStore.get().p < ENDING_FROM_P || busy) return;
          armed.current = false;
          show.current();
        }, ENDING_DELAY_MS);
      } else if (p < ENDING_FROM_P && timer.current !== undefined) {
        window.clearTimeout(timer.current);
        timer.current = undefined;
      }
    };
    check();
    const off = scrollStore.subscribe(check);
    return () => {
      off();
      window.clearTimeout(timer.current);
      timer.current = undefined;
    };
  }, [enabled, busy]);

  const close = () => {
    setSummary(null);
    closeDialog('ending');
  };
  return { summary, close, request: () => show.current() };
}
