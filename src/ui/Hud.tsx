'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SCENE } from '@/lib/scene/config';
import { cameraD } from '@/lib/scroll/scroll';
import { isFinal } from '@/lib/layout/exhibits';
import { markerPositions, readingYear, TIMELINE, yearAt, yearFraction } from '@/lib/travel/timeline';
import { BRAND } from '@/content/brand';
import { BrandLogo } from './BrandLogo';
import { Icon } from './icons';
import { scrollStore, useStore, viewportStore } from './stores';
import { ANCHORS, cameraStore, hudYearStore, PLACED } from './travel/travelStore';
import { useVisited } from './visited';
import Link from 'next/link';
import { TrophyButton } from './achievements/TrophyButton';

const END_LABEL = 'Fin de la visite';

/** The camera's distance: from the rig when the scene runs, otherwise from the scroll. */
const camDistance = () => cameraStore.get()?.d ?? cameraD(scrollStore.get().p, viewportStore.get().hinge);

/** One marker per work, at its year; the final work closes the scale at 2046. */
const MARKS = (() => {
  const years = PLACED.map((p) => (isFinal(p.exhibit) ? TIMELINE.to : p.exhibit.year));
  const at = markerPositions(years);
  return PLACED.map((p, i) => ({ exhibit: p.exhibit, at: at[i] }));
})();

type Props = Readonly<{ onOpenMap: () => void; onTravel?: (id: string) => void; pass?: ReactNode }>;

/**
 * The hall's heads-up display: the team at top left, the accessible visit and the museum map at top right, the
 * 2006 → 2046 timeline at bottom centre (its year read from the works around the camera, a marker per work that travels
 * to it) and the visitor pass at bottom right. It appears once the landing has dropped.
 */
export function Hud({ onOpenMap, onTravel, pass }: Props) {
  const fill = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState<number>(() => readingYear(camDistance(), ANCHORS));
  const [ended, setEnded] = useState(false);
  const [shown, setShown] = useState(false);
  const counting = useStore(hudYearStore);
  const visited = useVisited();
  const seen = useMemo(() => new Set(visited), [visited]);

  useEffect(() => {
    const apply = () => {
      const { p } = scrollStore.get();
      const end = p >= SCENE.scroll.walkEnd;
      const d = camDistance();
      const counted = hudYearStore.get();
      const at = end ? 1 : yearFraction(counted ?? yearAt(d + TIMELINE.readAheadM, ANCHORS));
      const pct = `${(at * 100).toFixed(2)}%`;
      if (fill.current) fill.current.style.width = pct;
      if (knob.current) knob.current.style.left = pct;
      setYear(counted ?? readingYear(d, ANCHORS));
      setEnded(end && counted === null);
      setShown(p >= SCENE.drop.fadeFrom);
    };
    apply();
    const offs = [scrollStore.subscribe(apply), cameraStore.subscribe(apply), hudYearStore.subscribe(apply)];
    return () => offs.forEach((off) => off());
  }, []);

  const label = ended ? END_LABEL : String(counting ?? year);

  return (
    <div className={shown ? 'hud hud--shown' : 'hud'} data-testid="hud">
      <div className="hud__brand">
        <BrandLogo className="hud__logo" size={36} />
        <div className="hud__team">
          <span className="hud__name">{BRAND.teamName}</span>
          <span className="hud__sub">MUSÉE 2046</span>
        </div>
      </div>
      <nav className="hud__nav" aria-label="Navigation du musée">
        <Link href="/visite" className="hud__btn">
          <Icon name="access" size={18} />
          <span className="hud__btn-label">Visite accessible</span>
        </Link>
        <button type="button" className="hud__btn" aria-haspopup="dialog" onClick={onOpenMap}>
          <Icon name="map" size={18} />
          <span className="hud__btn-label">Plan du musée</span>
        </button>
        <TrophyButton />
      </nav>
      <div className="hud__timeline">
        <span className="hud__end" aria-hidden="true">
          2006
        </span>
        <div className="hud__rail">
          <div
            className="hud__track"
            role="progressbar"
            aria-label="Avancée dans le temps"
            aria-valuemin={TIMELINE.from}
            aria-valuemax={TIMELINE.to}
            aria-valuenow={ended ? TIMELINE.to : year}
            aria-valuetext={ended ? END_LABEL : `Année ${label}`}
          >
            <div ref={fill} className="hud__fill" />
          </div>
          <ol className="hud__marks" aria-label="Œuvres sur la frise">
            {MARKS.map(({ exhibit, at }) => {
              const done = seen.has(exhibit.id);
              return (
                <li key={exhibit.id} className="hud__mark-slot" style={{ left: `${(at * 100).toFixed(2)}%` }}>
                  <button
                    type="button"
                    className={done ? 'hud__mark hud__mark--seen' : 'hud__mark'}
                    aria-label={done ? `${exhibit.title}, déjà vue` : exhibit.title}
                    onClick={() => onTravel?.(exhibit.id)}
                  >
                    <span className="hud__tip" aria-hidden="true">
                      <span className="hud__tip-year">{isFinal(exhibit) ? '2026 → 2046' : exhibit.year}</span>{' '}
                      {exhibit.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div ref={knob} className="hud__knob" aria-hidden="true">
            <span className={ended ? 'hud__now hud__now--end' : 'hud__now'}>{label}</span>
          </div>
        </div>
        <span className={ended ? 'hud__end hud__end--reached' : 'hud__end'} aria-hidden="true">
          2046
        </span>
      </div>
      {pass && <div className="hud__pass">{pass}</div>}
    </div>
  );
}
