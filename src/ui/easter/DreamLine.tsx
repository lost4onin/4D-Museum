'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { EGG } from '@/lib/easter';
import { dreamRequested, dreamWords, isDreamHour } from '@/lib/easter/dream';
import { emit } from '@/lib/events';

const subscribeNone = () => () => {};
const isDreaming = () => isDreamHour(new Date()) || dreamRequested(window.location.search);

/** A guard line that, at 3 am (or with `?reve=1`), wobbles in colours it should not have. Otherwise it is plain text. */
export function DreamLine({ text }: Readonly<{ text: string }>) {
  const dream = useSyncExternalStore(subscribeNone, isDreaming, () => false);
  useEffect(() => {
    if (dream) emit({ type: 'easter.found', id: EGG.dream });
  }, [dream]);
  if (!dream) return <>{text}</>;
  return (
    <>
      <span className="sr-only">{text}</span>
      <span className="dream-line" aria-hidden="true">
        {dreamWords(text).map((w, i) =>
          w.text.trim() === '' ? (
            w.text
          ) : (
            <span key={i} className="dream-line__word" style={{ color: w.color, animationDelay: `${w.delay}s` }}>
              {w.text}
            </span>
          ),
        )}
      </span>
    </>
  );
}
