'use client';

import { useEffect, useId, useRef } from 'react';
import type { VisitorPass } from '@/modules/guard/pass';
import { useFocusTrap } from '../useFocusTrap';
import { GuardGame } from './GuardGame';

type Props = Readonly<{
  onClose: () => void;
  onPass: (pass: VisitorPass) => void;
  autoStart?: boolean;
}>;

/**
 * The guard as a glass dialog in the hall: one exit, « Plus tard » (or Esc), and the focus starts on the primary
 * action so that Enter begins the interrogation instead of leaving it.
 */
export function GuardDialog({ onClose, onPass, autoStart }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(dialog, onClose);
  // After the trap (which focuses the first control, the exit button): move to « Commencer l’interrogatoire ».
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>('.guard__actions .btn-primary')?.focus();
  }, []);

  return (
    <div className="guard-overlay">
      <div className="guard-overlay__veil" aria-hidden="true" />
      <div ref={dialog} className="guard-dialog glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <GuardGame
          titleId={titleId}
          onQuit={onClose}
          quitLabel="Plus tard"
          onPass={onPass}
          onEnter={onClose}
          autoStart={autoStart}
          introNote="Le défilement est en pause pendant le contrôle. Si vous partez, vous gardez le pass « Visiteur non contrôlé »."
        />
      </div>
    </div>
  );
}
