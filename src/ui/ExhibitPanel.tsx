'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { sourceLabel } from '@/content/cartels';
import { EXHIBITS } from '@/content/exhibits';
import type { Exhibit } from '@/content/types';
import { CoachMark } from './flow/CoachMarks';
import { coachCopy, coachSeen, isTouch } from './flow/coach';
import { neighbours } from './flow/neighbours';
import { useMoreBelow } from './flow/useMoreBelow';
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
  /** Goes to the previous or next work. Without it the buttons are not shown. */
  onGo?: (id: string) => void;
}>;

/** Gold corner brackets and the ring the item floats above (artboard "Panneau d’œuvre"). */
function VitrineFrame() {
  return (
    <svg className="exhibit-panel__frame" aria-hidden="true" viewBox="0 0 300 400" preserveAspectRatio="none">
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

function Sources({ urls }: Readonly<{ urls: readonly string[] }>) {
  if (urls.length === 0) return null;
  return (
    <p className="exhibit-panel__sources">
      <span>{urls.length > 1 ? 'Sources' : 'Source'}</span>
      {urls.map((url) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          {sourceLabel(url)}
          <span className="sr-only"> (nouvel onglet)</span>
        </a>
      ))}
    </p>
  );
}

function WorkLink({ work, dir, onGo }: Readonly<{ work: Exhibit; dir: 'prev' | 'next'; onGo: (id: string) => void }>) {
  const label = work.yearLabel ?? String(work.year);
  return (
    <button type="button" className={`exhibit-panel__go exhibit-panel__go--${dir}`} onClick={() => onGo(work.id)}>
      {dir === 'prev' && (
        <span className="exhibit-panel__flip" aria-hidden="true">
          <Icon name="arrow-right" size={18} />
        </span>
      )}
      <span className="exhibit-panel__go-text">
        <span className="exhibit-panel__go-dir">{dir === 'prev' ? 'Précédente' : 'Suivante'} · {label}</span>
        <span className="exhibit-panel__go-title">{work.title}</span>
      </span>
      {dir === 'next' && <Icon name="arrow-right" size={18} />}
    </button>
  );
}

/** The glass cartel opened by clicking an exhibit: vitrine on the left, the exhibit's story on the right. */
export function ExhibitPanel({ exhibit, onClose, onTurn, vitrineRef, leaving = false, onGo }: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [turnDeg, setTurnDeg] = useState(0);
  const [coach, setCoach] = useState(() => !coachSeen('drag'));
  const [touch] = useState(isTouch);
  const more = useMoreBelow(dialog);
  useFocusTrap(dialog, onClose);
  // After the trap has put the focus on the first control: a screen reader starts at the work's title.
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [exhibit.id]);

  const onVitrineKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    setTurnDeg((d) => (d + dir * TURN_STEP_DEG + 360) % 360);
    onTurn?.(dir * TURN_STEP);
  };

  const { prev, next } = onGo ? neighbours(EXHIBITS, exhibit.id) : {};
  const isLens = exhibit.kind === 'lens' || exhibit.challenge;
  const when = exhibit.yearLabel ?? String(exhibit.year);
  const hasMeta = Boolean(exhibit.where || exhibit.who);
  return (
    <div className={leaving ? 'exhibit-overlay exhibit-overlay--leaving' : 'exhibit-overlay'}>
      <button type="button" className="exhibit-overlay__backdrop" tabIndex={-1} aria-label="Fermer le cartel" onClick={onClose} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={more ? 'exhibit-panel glass exhibit-panel--more' : 'exhibit-panel glass'}
      >
        <div className="exhibit-panel__top">
          <p className="exhibit-panel__kicker">
            {exhibit.domain ? `${exhibit.domain} · ` : ''}
            {exhibit.future ? 'Souvenir du futur' : 'Cartel'}
          </p>
          <button type="button" aria-label="Fermer" className="exhibit-panel__close" onClick={onClose}>
            <Icon name="close" size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="exhibit-panel__body">
          <figure className="exhibit-panel__figure">
            <div className="exhibit-panel__stage">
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
                onPointerDown={() => setCoach(false)}
              >
                <VitrineFrame />
              </div>
              {coach && <CoachMark id="drag" onDone={() => setCoach(false)} className="coach--vitrine" />}
            </div>
            <figcaption>{coachCopy('drag', touch)}</figcaption>
          </figure>

          <div className="exhibit-panel__text">
            <div className="exhibit-panel__heading">
              <span className="exhibit-panel__year">{when}</span>
              <h2 id={titleId} ref={title} tabIndex={-1}>
                {exhibit.title}
              </h2>
              {exhibit.tagline && <p className="exhibit-panel__tagline">{exhibit.tagline}</p>}
              <DiamondDivider />
            </div>
            {hasMeta && (
              <dl className="exhibit-panel__meta">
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
            )}
            <Section title="L’histoire" text={exhibit.story} />
            <Section title="Pourquoi ça compte pour 2046" text={exhibit.whyItMatters} />
            {exhibit.coda && <p className="exhibit-panel__coda">{exhibit.coda}</p>}
            {isLens && (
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
          <Sources urls={exhibit.sources ?? []} />
          {(prev || next) && onGo && (
            <nav className="exhibit-panel__works" aria-label="Autres œuvres">
              {prev ? <WorkLink work={prev} dir="prev" onGo={onGo} /> : <span />}
              {next ? <WorkLink work={next} dir="next" onGo={onGo} /> : <span />}
            </nav>
          )}
          <span className="exhibit-panel__esc">Échap pour fermer</span>
        </div>
        <div className="exhibit-panel__fade" aria-hidden="true" />
      </div>
    </div>
  );
}
