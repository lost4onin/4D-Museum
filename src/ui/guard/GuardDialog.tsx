'use client';

import { useId, useRef } from 'react';
import type { VisitorPass } from '@/modules/guard/pass';
import { useFocusTrap } from '../useFocusTrap';
import { GuardGame } from './GuardGame';

type Props = Readonly<{
  onClose: () => void;
  onSkip: () => void;
  onPass: (pass: VisitorPass) => void;
  autoStart?: boolean;
}>;

/** The guard as a glass dialog in the hall. Esc, "Quitter" and "Passer" close it at any moment. */
export function GuardDialog({ onClose, onSkip, onPass, autoStart }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(dialog, onClose);

  return (
    <div className="guard-overlay">
      <div className="guard-overlay__veil" aria-hidden="true" />
      <div ref={dialog} className="guard-dialog glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <GuardGame
          titleId={titleId}
          onQuit={onClose}
          onSkip={onSkip}
          onPass={onPass}
          onEnter={onClose}
          autoStart={autoStart}
          introNote="Le défilement est en pause pendant le contrôle. Passer vous donne le pass « Visiteur non contrôlé »."
        />
      </div>
    </div>
  );
}
