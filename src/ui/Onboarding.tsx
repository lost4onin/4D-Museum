'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { BRANDAK } from '@/content/brandak';
import { SCENE } from '@/lib/scene/config';
import { Icon } from './icons';
import { Illustration } from './Illustration';
import { scrollStore } from './stores';
import { useFocusTrap } from './useFocusTrap';

export const ONBOARDED_KEY = 'musee2046:onboarded';

const STEPS = [
  {
    src: BRANDAK.onboarding.map,
    title: 'Défilez pour avancer',
    text: 'Chaque mouvement de molette vous fait avancer dans le temps, de 2006 à 2046.',
  },
  {
    src: BRANDAK.onboarding.tap,
    title: 'Cliquez sur une œuvre',
    text: 'Survolez-la : elle tourne sur elle-même. Cliquez pour l’attirer à vous.',
  },
  {
    src: BRANDAK.onboarding.hint,
    title: 'L’œuvre vient à vous',
    text: 'Elle se pose dans sa vitrine, avec son cartel. Glissez pour la tourner.',
  },
];

function seen(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDED_KEY) === '1';
  } catch {
    return false;
  }
}

function remember() {
  try {
    window.localStorage.setItem(ONBOARDED_KEY, '1');
  } catch {
    // Private browsing: the help may show again next time, which is harmless.
  }
}

/** Opens the help once, the first time the visitor lands in the hall after the drop. */
export function useOnboarding(blocked: boolean): [boolean, () => void] {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (blocked || seen()) return;
    const check = () => {
      if (scrollStore.get().p >= SCENE.scroll.dropEnd && !seen()) setOpen(true);
    };
    check();
    return scrollStore.subscribe(check);
  }, [blocked]);
  const close = () => {
    remember();
    setOpen(false);
  };
  return [open, close];
}

/** « Comment visiter »: the three gestures of the 3D museum, with the Brandak onboarding illustrations. */
export function Onboarding({ onClose }: Readonly<{ onClose: () => void }>) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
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
          {STEPS.map((s, i) => (
            <li key={s.title} className="onboarding__step">
              <Illustration src={s.src} size={160} className="onboarding__art" />
              <span className="onboarding__n">{i + 1}</span>
              <h3 className="onboarding__title">{s.title}</h3>
              <p className="onboarding__text">{s.text}</p>
            </li>
          ))}
        </ol>
        <button type="button" className="btn-primary onboarding__go" onClick={onClose}>
          Commencer la visite
          <Icon name="arrow-right" size={20} />
        </button>
      </div>
    </div>
  );
}
