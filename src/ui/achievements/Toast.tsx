'use client';

import { useCallback, useEffect, useState } from 'react';
import { definitionOf, TIER_LABEL } from '@/lib/achievements/definitions';
import { on } from '@/lib/events';
import { useActiveDialog } from '../flow/dialogs';
import { openAchievements } from './achievementsStore';
import { TierIcon } from './TierIcon';

/** How long a toast stays, then how long it takes to leave before the next one comes. */
export const TOAST_MS = 5000;
export const TOAST_EXIT_MS = 320;

interface Shown {
  queue: string[];
  current: string | null;
  leaving: boolean;
}

/**
 * Toasts for new achievements, top left under the brand row. One at a time, queued; it is a polite live region and
 * never takes focus. Clicking the toast opens the panel.
 */
export function ToastHost() {
  const [shown, setShown] = useState<Shown>({ queue: [], current: null, leaving: false });
  // A dialog (the cartel, the map...) has the floor: the toast waits, its timer paused, and comes back after.
  const paused = useActiveDialog() !== null;

  useEffect(() => on('achievement.unlocked', ({ id }) => setShown((s) => ({ ...s, queue: [...s.queue, id] }))), []);

  // Next in line (adjusted during render, not in an effect).
  if (shown.current === null && shown.queue.length > 0) {
    const [next, ...rest] = shown.queue;
    setShown({ queue: rest, current: next, leaving: false });
  }

  // Leave after a while, then clear.
  useEffect(() => {
    if (shown.current === null || paused) return;
    const timer = window.setTimeout(
      () => setShown((s) => (s.leaving ? { ...s, current: null, leaving: false } : { ...s, leaving: true })),
      shown.leaving ? TOAST_EXIT_MS : TOAST_MS,
    );
    return () => window.clearTimeout(timer);
  }, [shown.current, shown.leaving, paused]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = useCallback(() => {
    setShown((s) => ({ ...s, current: null, leaving: false }));
    openAchievements();
  }, []);

  const def = shown.current ? definitionOf(shown.current) : undefined;
  return (
    <div className="ach-toasts" data-paused={paused || undefined} role="status" aria-live="polite" data-testid="ach-toasts">
      {def && (
        <button
          type="button"
          key={def.id}
          className={shown.leaving ? `ach-toast ach-toast--${def.tier} ach-toast--out` : `ach-toast ach-toast--${def.tier}`}
          onClick={open}
          aria-label={`Succès débloqué : ${def.name}. ${def.description} Ouvrir la liste des succès.`}
        >
          <TierIcon tier={def.tier} size={40} />
          <span className="ach-toast__body">
            <span className="ach-toast__eyebrow">Succès débloqué · {TIER_LABEL[def.tier]}</span>
            <span className="ach-toast__name">{def.name}</span>
            <span className="ach-toast__desc">{def.description}</span>
          </span>
        </button>
      )}
    </div>
  );
}
