'use client';

import { useId, useRef } from 'react';
import { coachCopy, isTouch, type CoachId } from './flow/coach';
import { Icon } from './icons';
import { useFocusTrap } from './useFocusTrap';

/** Kept for the visitors who saw the old three-step modal: the coach marks start fresh. */
export const ONBOARDED_KEY = 'musee2046:onboarded';

const GESTURES: { id: CoachId; extra: string }[] = [
  { id: 'scroll', extra: 'Le temps file de 2006 à 2046 sous vos yeux.' },
  { id: 'click', extra: 'Survolez une œuvre : elle tourne sur elle-même.' },
  { id: 'drag', extra: 'Dans sa vitrine, l’œuvre se retourne dans tous les sens.' },
];

/** « Comment visiter »: the three gestures in three lines, opened on demand from the museum map. */
export function Onboarding({ onClose }: Readonly<{ onClose: () => void }>) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const touch = isTouch();
  useFocusTrap(dialog, onClose);
  return (
    <div className="map-overlay">
      <button type="button" className="map-overlay__backdrop" tabIndex={-1} aria-label="Fermer l’aide" onClick={onClose} />
      <div ref={dialog} className="onboarding glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="museum-map__header">
          <h2 id={titleId} className="museum-map__title">
            Comment visiter
          </h2>
          <button type="button" className="museum-map__close" aria-label="Fermer" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <ol className="onboarding__steps">
          {GESTURES.map((g, i) => (
            <li key={g.id} className="onboarding__step">
              <span className="onboarding__n">{i + 1}</span>
              <div>
                <h3 className="onboarding__title">{coachCopy(g.id, touch)}</h3>
                <p className="onboarding__text">{g.extra}</p>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-primary onboarding__go" onClick={onClose}>
          Compris
          <Icon name="arrow-right" size={20} />
        </button>
      </div>
    </div>
  );
}
