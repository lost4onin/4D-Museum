'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import { layoutExhibits } from '@/lib/layout/exhibits';
import { EGG } from '@/lib/easter';
import {
  APPRECIATION_KEY,
  appreciate,
  appreciationLabel,
  parseAppreciations,
  placeCard,
  type Box,
  underLabel,
  soapstoneView,
  soapstoneWorld,
  SOAPSTONES,
  type Appreciations,
  type SoapstoneSpot,
  type SoapstoneWorld,
} from '@/lib/easter/soapstone';
import { emit } from '@/lib/events';
import { useActiveDialog } from '../flow/dialogs';
import { SCENE } from '@/lib/scene/config';
import { scrollStore, viewportStore } from '../stores';
import { cameraStore, travelStore } from '../travel/travelStore';

interface Placed extends SoapstoneSpot {
  world: SoapstoneWorld;
}

const placedSpots = (): Placed[] => {
  const left = layoutExhibits(EXHIBITS).filter((p) => p.side === -1);
  return SOAPSTONES.flatMap((s) => {
    const col = left[s.leftIndex];
    return col ? [{ ...s, world: soapstoneWorld(col.d, -1) }] : [];
  });
};

function readCounts(): Appreciations {
  if (typeof window === 'undefined') return { counts: {} };
  try {
    return parseAppreciations(window.localStorage.getItem(APPRECIATION_KEY));
  } catch {
    return { counts: {} };
  }
}

/** Boxes a card must not cover: the exhibits' plaques and the achievement toast. */
const avoidBoxes = (): Box[] =>
  [...document.querySelectorAll<HTMLElement>('.item-label, .ach-toast')].map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  });

function Soapstone({ spot, counts, onRate }: Readonly<{ spot: Placed; counts: Appreciations; onRate: (id: string) => void }>) {
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const reveal = useCallback(() => {
    setOpen(true);
    emit({ type: 'easter.found', id: EGG.soapstone });
  }, []);

  // Follows the camera by writing the style directly: no React render per frame.
  useEffect(() => {
    const place = () => {
      const el = root.current;
      const cam = cameraStore.get();
      if (!el) return;
      // Over the landing page (before the drop ends) there is no road to hang a message on.
      const walking = scrollStore.get().p >= SCENE.scroll.dropEnd;
      const v = cam && walking ? soapstoneView(spot.world, cam.d, viewportStore.get().f, window.innerWidth, window.innerHeight) : null;
      // Never under a plaque label: it waits, hidden, until the label has moved off.
      const hidden = !v || (!open && underLabel(v, avoidBoxes()));
      el.style.visibility = hidden ? 'hidden' : 'visible';
      if (!v || hidden) return;
      el.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px)`;
      el.style.opacity = String(v.opacity);
      // An open card stays inside the viewport and off the plaques.
      const card = el.querySelector<HTMLElement>('.soapstone__card');
      if (card) {
        const at = placeCard(v, { w: card.offsetWidth, h: card.offsetHeight }, { w: window.innerWidth, h: window.innerHeight }, avoidBoxes());
        card.style.setProperty('--shift', `${at.shift.toFixed(1)}px`);
        card.dataset.side = at.side;
      }
    };
    place();
    const offs = [cameraStore.subscribe(place), viewportStore.subscribe(place), scrollStore.subscribe(place)];
    window.addEventListener('resize', place);
    return () => {
      offs.forEach((off) => off());
      window.removeEventListener('resize', place);
    };
  }, [spot, open]);

  const n = counts.counts[spot.id] ?? 0;
  return (
    <div ref={root} className="soapstone" style={{ visibility: 'hidden' }} onMouseLeave={() => setOpen(false)} onBlur={(e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
    }}>
      <div className="soapstone__anchor">
        <button
          type="button"
          className="soapstone__glyph"
          aria-label="Message laissé sur la route"
          aria-expanded={open}
          onMouseEnter={reveal}
          onFocus={reveal}
          onClick={() => (open ? setOpen(false) : reveal())}
        >
          <span aria-hidden="true">✦</span>
        </button>
        {!open && (
          <span className="soapstone__tag" aria-hidden="true">
            Message laissé
          </span>
        )}
        {open && (
          <div className="soapstone__card" role="group" aria-label="Message">
            <p className="soapstone__text">{spot.text}</p>
            <div className="soapstone__row">
              <button type="button" className="soapstone__rate" onClick={() => onRate(spot.id)}>
                Apprécier
              </button>
              <span className="soapstone__count" aria-live="polite">
                {appreciationLabel(n)}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const subscribeNone = () => () => {};

/** Orange-soapstone messages by two columns on the left of the road. They appear when the camera comes close, never over the landing. */
export function Soapstones() {
  const active = useActiveDialog();
  const traveling = useSyncExternalStore(travelStore.subscribe, () => travelStore.get() !== null, () => false);
  const client = useSyncExternalStore(subscribeNone, () => true, () => false);
  const [spots] = useState(placedSpots);
  const [counts, setCounts] = useState<Appreciations>(readCounts);
  const rate = useCallback((id: string) => {
    setCounts((c) => {
      const next = appreciate(c, id);
      try {
        window.localStorage.setItem(APPRECIATION_KEY, JSON.stringify(next));
      } catch {
        // Private mode: the count lives for this visit only.
      }
      return next;
    });
  }, []);
  if (!client || active !== null || traveling) return null;
  return (
    <div className="soapstones">
      {spots.map((s) => (
        <Soapstone key={s.id} spot={s} counts={counts} onRate={rate} />
      ))}
    </div>
  );
}
