'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SCENE } from '@/lib/scene/config';
import { walkFraction, walkYear } from '@/lib/scroll/scroll';
import { BRAND } from '@/content/brand';
import { BrandLogo } from './BrandLogo';
import { Icon } from './icons';
import { scrollStore } from './stores';
import Link from 'next/link';
import { TrophyButton } from './achievements/TrophyButton';

/**
 * The hall's heads-up display: the team at top left, the accessible visit and the museum map at top right, and the
 * 2006 → 2046 timeline at bottom centre, and the visitor pass at bottom right. It appears once the landing has dropped.
 */
export function Hud({ onOpenMap, pass }: Readonly<{ onOpenMap: () => void; pass?: ReactNode }>) {
  const fill = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const [year, setYear] = useState<number>(SCENE.exhibits.baseYear);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const apply = () => {
      const { p } = scrollStore.get();
      const pct = `${(walkFraction(p) * 100).toFixed(2)}%`;
      if (fill.current) fill.current.style.width = pct;
      if (knob.current) knob.current.style.left = pct;
      setYear(walkYear(p));
      setShown(p >= SCENE.drop.fadeFrom);
    };
    apply();
    return scrollStore.subscribe(apply);
  }, []);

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
      <div
        className="hud__timeline"
        role="progressbar"
        aria-label="Avancée dans le temps"
        aria-valuemin={2006}
        aria-valuemax={2046}
        aria-valuenow={year}
        aria-valuetext={`Année ${year}`}
      >
        <div className="hud__years" aria-hidden="true">
          <span>2006</span>
          <span className="hud__now">{year}</span>
          <span>2046</span>
        </div>
        <div className="hud__track">
          <div ref={fill} className="hud__fill" />
          <div ref={knob} className="hud__knob" />
        </div>
      </div>
      {pass && <div className="hud__pass">{pass}</div>}
    </div>
  );
}
