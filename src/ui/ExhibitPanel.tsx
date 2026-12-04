'use client';

import Link from 'next/link';
import { useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { Exhibit } from '@/content/types';
import { DiamondDivider, Icon } from './icons';
import { useFocusTrap } from './useFocusTrap';

/** One arrow-key press turns the item by 15°. */
const TURN_STEP = Math.PI / 12;
const TURN_STEP_DEG = 15;

type Props = Readonly<{
  exhibit: Exhibit;
  onClose: () => void;
  /** Keyboard turning of the item in the vitrine, in radians (drag is handled by the flight layer). */
  onTurn?: (deltaRad: number) => void;
  /** The 300 × 400 vitrine the clicked item flies into. */
  vitrineRef: RefObject<HTMLDivElement | null>;
  /** True while the item flies back to its column: the panel fades out. */
  leaving?: boolean;
}>;

/** Gold corner brackets, the ring the item floats above, and a turning arrow (artboard "Panneau d’œuvre"). */
function VitrineFrame({ markerId }: Readonly<{ markerId: string }>) {
  return (
    <svg className="exhibit-panel__frame" aria-hidden="true" viewBox="0 0 300 400" preserveAspectRatio="none">
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M0 0 10 5 0 10z" fill="#FFA51F" />
        </marker>
      </defs>
      <path d="M43,320 A107,20 0 1 0 234,306" fill="none" stroke="#FFA51F" strokeWidth="1.6" markerEnd={`url(#${markerId})`} />
      <ellipse cx="150" cy="345" rx="66" ry="9" fill="#0B1433" fillOpacity=".45" />
      <ellipse cx="150" cy="360" rx="90" ry="12" fill="none" stroke="#FFA51F" strokeWidth="2" />
      <g fill="none" stroke="#FFA51F" strokeWidth="2">
        <path d="M12,32 V12 H32" />
        <path d="M268,12 H288 V32" />
        <path d="M12,368 V388 H32" />
        <path d="M268,388 H288 V368" />
      </g>
    </svg>
  );
}

function Section({ title, text }: Readonly<{ title: string; text: string }>) {
  if (!text) return null;
  return (
    <section className="exhibit-panel__section">
      <h3>{title}</h3>
      <p>{text}</p>
    </section>
  );
}

/** The glass cartel opened by clicking an exhibit: vitrine on the left, the exhibit's story on the right. */
export function ExhibitPanel({ exhibit, onClose, onTurn, vitrineRef, leaving = false }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const markerId = useId();
  const [turnDeg, setTurnDeg] = useState(0);
  useFocusTrap(dialog, onClose);

  const onVitrineKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    setTurnDeg((d) => (d + dir * TURN_STEP_DEG + 360) % 360);
    onTurn?.(dir * TURN_STEP);
  };

  const provisional = !exhibit.story;
  return (
    <div className={leaving ? 'exhibit-overlay exhibit-overlay--leaving' : 'exhibit-overlay'}>
      <button type="button" className="exhibit-overlay__backdrop" tabIndex={-1} aria-label="Fermer le cartel" onClick={onClose} />
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId} className="exhibit-panel glass">
        <div className="exhibit-panel__top">
          <div className="exhibit-panel__kicker">
            <span>CARTEL / {exhibit.year}</span>
            {provisional && <span className="exhibit-panel__chip">Contenu provisoire</span>}
          </div>
          <button type="button" aria-label="Fermer" className="exhibit-panel__close" onClick={onClose}>
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="exhibit-panel__body">
          <figure className="exhibit-panel__figure">
            <div
              ref={vitrineRef}
              role="slider"
              tabIndex={0}
              aria-label="Tourner l’œuvre dans sa vitrine"
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={turnDeg}
              aria-valuetext={`${turnDeg}°`}
              className="exhibit-panel__vitrine"
              onKeyDown={onVitrineKey}
            >
              <VitrineFrame markerId={markerId} />
            </div>
            <figcaption>VITRINE / GLISSEZ POUR TOURNER</figcaption>
          </figure>

          <div className="exhibit-panel__text">
            <div className="exhibit-panel__heading">
              <span className="exhibit-panel__year">{exhibit.year}</span>
              <h2 id={titleId}>{exhibit.title}</h2>
              <DiamondDivider />
            </div>
            <dl className="exhibit-panel__meta">
              <div>
                <dt>Année</dt>
                <dd>{exhibit.year}</dd>
              </div>
              {exhibit.where && (
                <div>
                  <dt>Où</dt>
                  <dd>{exhibit.where}</dd>
                </div>
              )}
              {exhibit.who && (
                <div>
                  <dt>Qui</dt>
                  <dd>{exhibit.who}</dd>
                </div>
              )}
            </dl>
            <Section title="L’histoire" text={exhibit.story || exhibit.summary} />
            <Section title="Pourquoi ça compte pour 2046" text={exhibit.whyItMatters} />
            {exhibit.kind === 'lens' && (
              <div className="exhibit-panel__action">
                <Link href="/detecteur" className="btn-primary btn-primary--truth exhibit-panel__open">
                  Ouvrir le détecteur
                  <Icon name="arrow-right" size={20} />
                </Link>
                <span className="exhibit-panel__action-hint">Collez un texte, ou essayez l’un des trois exemples.</span>
              </div>
            )}
          </div>
        </div>

        <div className="exhibit-panel__footer">
          <span>{exhibit.sources?.length ? `Sources : ${exhibit.sources.join(', ')}` : ''}</span>
          <span>Échap ou clic à l’extérieur pour fermer</span>
        </div>
      </div>
    </div>
  );
}
