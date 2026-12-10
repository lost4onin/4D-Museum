'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CAPTION_TEXT, captionTimings, unmasks, type CaptionPhase } from '@/lib/easter/caption';
import { EGG } from '@/lib/easter';
import { emit, on } from '@/lib/events';
import { reducedMotion } from '../stores';
import { captionFont } from './fonts';

/**
 * « VOUS ÊTES DÉMASQUÉ »: when the guard's verdict is « Machine suspectée », a dark band crosses the screen with a slow,
 * slightly zooming caption. A click or Esc dismisses it; the verdict screen carries on underneath, untouched.
 */
export function UnmaskedCaption() {
  const [phase, setPhase] = useState<CaptionPhase>('done');
  const [reduced, setReduced] = useState(false);
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);
  const dismiss = useCallback(() => {
    clear();
    setPhase('done');
  }, [clear]);

  useEffect(() => {
    const off = on('guard.verdict', ({ kind }) => {
      if (!unmasks(kind)) return;
      const isReduced = reducedMotion();
      const t = captionTimings(isReduced);
      clear();
      setReduced(isReduced);
      setPhase('in');
      emit({ type: 'easter.found', id: EGG.unmasked });
      timers.current = [
        window.setTimeout(() => setPhase('hold'), t.in),
        window.setTimeout(() => setPhase('out'), t.in + t.hold),
        window.setTimeout(() => setPhase('done'), t.in + t.hold + t.out),
      ];
    });
    return () => {
      off();
      clear();
    };
  }, [clear]);

  // Esc dismisses the caption first, and only it: the guard stays open on its verdict.
  useEffect(() => {
    if (phase === 'done') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      dismiss();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [phase, dismiss]);

  if (phase === 'done') return null;
  return (
    <div
      className={`unmasked unmasked--${phase}${reduced ? ' unmasked--reduced' : ''}`}
      role="status"
      onClick={dismiss}
      style={{ '--unmasked-in': `${captionTimings(reduced).in}ms`, '--unmasked-out': `${captionTimings(reduced).out}ms` } as React.CSSProperties}
    >
      <span className={`unmasked__text ${captionFont.className}`}>{CAPTION_TEXT}</span>
    </div>
  );
}
