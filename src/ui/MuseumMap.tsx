'use client';

import { useId, useRef } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { byPeriod } from '@/lib/layout/periods';
import { BRANDAK } from '@/content/brandak';
import { Icon } from './icons';
import { Illustration } from './Illustration';
import { useFocusTrap } from './useFocusTrap';
import Link from 'next/link';

type Props = Readonly<{ onClose: () => void; onPick: (id: string) => void }>;

/** "Plan du musée": every exhibit by period. Picking one walks to it and opens its cartel. */
export function MuseumMap({ onClose, onPick }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(dialog, onClose);

  return (
    <div className="map-overlay">
      <button type="button" className="map-overlay__backdrop" tabIndex={-1} aria-label="Fermer le plan" onClick={onClose} />
      <div ref={dialog} className="museum-map glass" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="museum-map__header">
          <Illustration src={BRANDAK.onboarding.map} size={64} className="museum-map__art" />
          <h2 id={titleId} className="museum-map__title">
            Plan du musée
          </h2>
          <button type="button" className="museum-map__close" aria-label="Fermer" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <p className="museum-map__intro">Toutes les œuvres, de 2006 à 2046. Choisissez-en une pour la rejoindre.</p>
        <div className="museum-map__periods">
          {byPeriod(EXHIBITS).map(({ period, exhibits }) => (
            <section key={period.from} className="museum-map__period" aria-label={`${period.from} → ${period.to}`}>
              <h3 className="museum-map__period-title">
                <span className="museum-map__range">
                  {period.from} → {period.to}
                </span>
                <span className="museum-map__name">{period.name}</span>
                {period.from === 2026 && <Illustration src={BRANDAK.rocket} size={28} className="museum-map__rocket" />}
              </h3>
              <ul className="museum-map__list">
                {exhibits.map((e) => (
                  <li key={e.id}>
                    <button type="button" className="museum-map__item" onClick={() => onPick(e.id)}>
                      <span className="museum-map__year">{e.year}</span>{' '}
                      <span className="museum-map__label">{e.title}</span>
                      {e.future && (
                        <>
                          {' '}
                          <span className="museum-map__tag">FUTUR</span>
                        </>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Link href="/visite" className="museum-map__access">
          <Icon name="access" size={18} />
          Visite accessible, sans 3D
        </Link>
      </div>
    </div>
  );
}
