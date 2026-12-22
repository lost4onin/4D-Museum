'use client';

import Link from 'next/link';
import { useId, useRef } from 'react';
import { BRANDAK } from '@/content/brandak';
import { fr } from '@/lib/fr';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { withCoda } from '@/lib/layout/periods';
import { useMoreBelow } from './flow/useMoreBelow';
import { Icon } from './icons';
import { Illustration } from './Illustration';
import { useFocusTrap } from './useFocusTrap';
import { useVisited } from './visited';

type Props = Readonly<{
  onClose: () => void;
  onPick: (id: string) => void;
  /** Opens « Comment visiter ». Without it the link is not shown. */
  onHelp?: () => void;
}>;

function Entry({ exhibit, seen, onPick }: Readonly<{ exhibit: Exhibit; seen: boolean; onPick: (id: string) => void }>) {
  const when = exhibit.yearLabel ?? String(exhibit.year);
  return (
    <li>
      <button type="button" className={seen ? 'museum-map__item museum-map__item--seen' : 'museum-map__item'} onClick={() => onPick(exhibit.id)}>
        <span className="museum-map__year">{when}</span>
        <span className="museum-map__label">{fr(exhibit.title)}</span>
        {exhibit.future && <span className="museum-map__tag">Futur</span>}
        <span className="museum-map__state">
          {seen ? (
            <>
              <Icon name="check" size={16} strokeWidth={2.2} />
              <span>Vue</span>
            </>
          ) : (
            <span className="sr-only">Pas encore vue</span>
          )}
        </span>
      </button>
    </li>
  );
}

/** « Plan du musée »: the timeline of works by period, with the ones already seen ticked, and the coda last. */
export function MuseumMap({ onClose, onPick, onHelp }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const visited = useVisited();
  const more = useMoreBelow(dialog);
  useFocusTrap(dialog, onClose);
  const { periods, coda } = withCoda(EXHIBITS);
  const seenCount = EXHIBITS.filter((e) => visited.includes(e.id)).length;

  return (
    <div className="map-overlay">
      <button type="button" className="map-overlay__backdrop" tabIndex={-1} aria-label="Fermer le plan" onClick={onClose} />
      <div
        ref={dialog}
        className={more ? 'museum-map glass museum-map--more' : 'museum-map glass'}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="museum-map__header">
          <Illustration src={BRANDAK.onboarding.map} size={56} className="museum-map__art" />
          <h2 id={titleId} className="museum-map__title">
            Plan du musée
          </h2>
          <button type="button" className="museum-map__close" aria-label="Fermer" onClick={onClose}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <p className="museum-map__intro">
          {seenCount}&nbsp;/&nbsp;{EXHIBITS.length} œuvres vues. Choisissez-en une pour la rejoindre.
        </p>
        <div className="museum-map__periods">
          {periods
            .filter(({ exhibits }) => exhibits.length > 0)
            .map(({ period, exhibits }) => (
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
                    <Entry key={e.id} exhibit={e} seen={visited.includes(e.id)} onPick={onPick} />
                  ))}
                </ul>
              </section>
            ))}
          {coda.length > 0 && (
            <section className="museum-map__period museum-map__period--coda" aria-label="Pour finir">
              <h3 className="museum-map__period-title">
                <span className="museum-map__range">Pour finir</span>
                <span className="museum-map__name">LE DÉTECTEUR</span>
              </h3>
              <ul className="museum-map__list">
                {coda.map((e) => (
                  <Entry key={e.id} exhibit={e} seen={visited.includes(e.id)} onPick={onPick} />
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="museum-map__foot">
          <Link href="/visite" className="museum-map__access">
            <Icon name="access" size={18} />
            Visite accessible, sans 3D
          </Link>
          {onHelp && (
            <button type="button" className="museum-map__access museum-map__help" onClick={onHelp}>
              <Icon name="question" size={18} />
              Comment visiter
            </button>
          )}
        </div>
        <div className="museum-map__fade" aria-hidden="true" />
      </div>
    </div>
  );
}
