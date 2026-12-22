'use client';

import { useCallback, useEffect, useState } from 'react';
import { ENDING_DELAY_MS, ENDING_FROM_P, ENDING_REARM_P } from '../ending/ending';
import { scrollStore } from '../stores';
import { definitionOf, TIER_LABEL } from '@/lib/achievements/definitions';
import { fr } from '@/lib/fr';
import { on } from '@/lib/events';
import { useActiveDialog } from '../flow/dialogs';
import { openAchievements, panelStore } from './achievementsStore';
import { useStoreValue } from './useStoreValue';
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
 * True for the first seconds after the visitor arrives at the final item (until the closing card's own delay has
 * passed): the lit finale is seen first, toasts wait. Walking back re-arms it.
 */
function useArrivalHold(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    let timer: number | undefined;
    let at = false;
    const check = () => {
      const { p } = scrollStore.get();
      if (p < ENDING_REARM_P) {
        at = false;
        window.clearTimeout(timer);
        timer = undefined;
        setHeld(false);
      } else if (p >= ENDING_FROM_P && !at) {
        at = true;
        setHeld(true);
        timer = window.setTimeout(() => setHeld(false), ENDING_DELAY_MS + 200);
      }
    };
    const off = scrollStore.subscribe(check);
    return () => {
      off();
      window.clearTimeout(timer);
    };
  }, []);
  return held;
}

/**
 * Toasts for new achievements, top left under the brand row. One at a time, queued; it is a polite live region and
 * never takes focus. Clicking the toast opens the panel.
 */
export function ToastHost() {
  const [shown, setShown] = useState<Shown>({ queue: [], current: null, leaving: false });
  // A dialog (the cartel, the map...) has the floor: the toast waits, its timer paused, and comes back after.
  const dialog = useActiveDialog();
  // The closing card has the floor on its own: no toast over it, they come back when it closes.
  const held = useArrivalHold() || dialog === 'ending';
  const panelOpen = useStoreValue(panelStore);
  const paused = dialog !== null || held || panelOpen;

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

  const def = shown.current && !held ? definitionOf(shown.current) : undefined;
  return (
    <div className="ach-toasts" data-paused={paused || undefined} role="status" aria-live="polite" data-testid="ach-toasts">
      {def && (
        // Not a tab stop: the live region announces it, the trophy button reaches the panel by keyboard.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div
          key={def.id}
          className={shown.leaving ? `ach-toast ach-toast--${def.tier} ach-toast--out` : `ach-toast ach-toast--${def.tier}`}
          onClick={open}
          aria-label={`Succès débloqué : ${def.name}. ${def.description} Ouvrir la liste des succès.`}
        >
          <TierIcon tier={def.tier} size={40} />
          <span className="ach-toast__body">
            <span className="ach-toast__eyebrow">Succès débloqué · {TIER_LABEL[def.tier]}</span>
            <span className="ach-toast__name">{fr(def.name)}</span>
            <span className="ach-toast__desc">{fr(def.description)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
