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

type MarkProps = Readonly<{ id: CoachId; onDone: () => void; className?: string; stay?: boolean }>;

/** The scroll hint stays until the visitor scrolls this much further than where it appeared (progress). */
export const SCROLL_HINT_DISMISS_P = 0.015;

/** One dismissable hint: role="status", marked as seen as soon as it shows. */
export function CoachMark({ id, onDone, className = '', stay = false }: MarkProps) {
  const [touch] = useState(isTouch);
  useEffect(() => {
    markCoach(id);
    if (stay) return;
    const t = window.setTimeout(onDone, SHOW_MS);
    return () => window.clearTimeout(t);
  }, [id, onDone, stay]);
  return (
    <div className={`coach ${className}`.trim()} role="status">
      <span>{coachCopy(id, touch)}</span>
      <button type="button" className="coach__close" aria-label="Fermer l’astuce" onClick={onDone}>
        <Icon name="close" size={16} strokeWidth={2} />
      </button>
    </div>
  );
}

interface CoachInput {
  shown: CoachId | null;
  wanted: CoachId | null;
  up: boolean;
  dialogOpen: boolean;
  p: number;
  startP: number;
}

/**
 * Which hint is on screen. The scroll hint stays until the visitor has scrolled `SCROLL_HINT_DISMISS_P` past where it
 * appeared; the click hint goes when the column is no longer up; a dialog dismisses any hint.
 */
export function nextCoach({ shown, wanted, up, dialogOpen, p, startP }: CoachInput): CoachId | null {
  if (dialogOpen) return null;
  const next = shown ?? wanted;
  if (next === 'scroll') return shown === null || p <= startP + SCROLL_HINT_DISMISS_P ? next : null;
  if (next === 'click' && !up) return null;
  return next;
}

const firstD = () => layoutExhibits(EXHIBITS)[0]?.d ?? Number.POSITIVE_INFINITY;

/** The two hints of the hall: how to advance, then how to open a work. The vitrine hint lives in the cartel. */
export function CoachMarks({ enabled }: Readonly<{ enabled: boolean }>) {
  const dialog = useActiveDialog();
  const { p } = useStore(scrollStore);
  const viewport = useStore(viewportStore);
  const [shown, setShown] = useState<CoachId | null>(null);
  const [startP, setStartP] = useState(0);
  const done = useCallback(() => setShown(null), []);

  // The hint waits until the painted landing mat has faded: it would sit on the mat's title.
  const camD = cameraD(p, viewport.hinge);
  const entered = p >= SCENE.scroll.dropEnd && camD + viewport.hinge >= SCENE.mat.fadeM;
  const up = columnIsUp(camD, firstD());
  let wanted: CoachId | null = null;
  if (enabled && entered && dialog === null && guardSeen()) {
    if (!coachSeen('scroll')) wanted = 'scroll';
    else if (up && !coachSeen('click')) wanted = 'click';
  }

  // Derived from the scroll, the dialogs and what was seen; adjusted during render rather than in an effect.
  const next = nextCoach({ shown, wanted, up, dialogOpen: dialog !== null, p, startP });
  if (next !== shown) {
    setShown(next);
    if (next === 'scroll') setStartP(p);
  }

  if (!shown) return null;
  return <CoachMark id={shown} onDone={done} className="coach--hall" stay={shown === 'scroll'} />;
}
