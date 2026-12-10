'use client';

import { useCallback, useEffect, useState } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { layoutExhibits } from '@/lib/layout/exhibits';
import { SCENE } from '@/lib/scene/config';
import { cameraD } from '@/lib/scroll/scroll';
import { scrollStore, useStore, viewportStore } from '../stores';
import { guardSeen } from '../guard/passStore';
import { Icon } from '../icons';
import { coachCopy, coachSeen, columnIsUp, isTouch, markCoach, type CoachId } from './coach';
import { useActiveDialog } from './dialogs';

/** A hint that stays at most this long on screen. */
const SHOW_MS = 9000;

type MarkProps = Readonly<{ id: CoachId; onDone: () => void; className?: string }>;

/** One dismissable hint: role="status", marked as seen as soon as it shows. */
export function CoachMark({ id, onDone, className = '' }: MarkProps) {
  const [touch] = useState(isTouch);
  useEffect(() => {
    markCoach(id);
    const t = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(t);
  }, [id, onDone]);
  return (
    <div className={`coach ${className}`.trim()} role="status">
      <span>{coachCopy(id, touch)}</span>
      <button type="button" className="coach__close" aria-label="Fermer l’astuce" onClick={onDone}>
        <Icon name="close" size={16} strokeWidth={2} />
      </button>
    </div>
  );
}

const firstD = () => layoutExhibits(EXHIBITS)[0]?.d ?? Number.POSITIVE_INFINITY;

/** The two hints of the hall: how to advance, then how to open a work. The vitrine hint lives in the cartel. */
export function CoachMarks({ enabled }: Readonly<{ enabled: boolean }>) {
  const dialog = useActiveDialog();
  const { p } = useStore(scrollStore);
  const viewport = useStore(viewportStore);
  const [shown, setShown] = useState<CoachId | null>(null);
  const done = useCallback(() => setShown(null), []);

  const entered = p >= SCENE.scroll.dropEnd;
  const up = columnIsUp(cameraD(p, viewport.hinge), firstD());
  let wanted: CoachId | null = null;
  if (enabled && entered && dialog === null && guardSeen()) {
    if (!coachSeen('scroll')) wanted = 'scroll';
    else if (up && !coachSeen('click')) wanted = 'click';
  }

  // Derived from the scroll, the dialogs and what was seen; adjusted during render rather than in an effect.
  // Moving on dismisses the scroll hint (the visitor has understood); a dialog dismisses any hint.
  let next = shown;
  if (next === null && wanted) next = wanted;
  if (next === 'scroll' && p > SCENE.scroll.dropEnd + 0.05) next = null;
  if (next === 'click' && !up) next = null;
  if (dialog !== null) next = null;
  if (next !== shown) setShown(next);

  if (!shown) return null;
  return <CoachMark id={shown} onDone={done} className="coach--hall" />;
}
