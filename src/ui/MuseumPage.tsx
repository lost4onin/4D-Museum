'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import type { FlightState } from '@/lib/exhibit/flight';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { dropAngleDeg, landingOpacity, progressFromScroll } from '@/lib/scroll/scroll';
import { hasWebGL } from '@/lib/webgl';
import { ExhibitPanel } from './ExhibitPanel';
import { Landing } from './Landing';
import { dispatchFlight, flightStore, reducedMotion, scrollStore, spinStore, useStore, viewportStore } from './stores';
import { useVitrineDrag } from './useVitrineDrag';

const Scene = dynamic(() => import('@/museum/Scene'), { ssr: false });
const FlightLayer = dynamic(() => import('@/museum/FlightLayer'), { ssr: false });

let webglCache: boolean | null = null;
const noopSubscribe = () => () => {};
const webglSnapshot = () => (webglCache ??= hasWebGL(document));
const webglServerSnapshot = () => null;

const maxScroll = () => document.documentElement.scrollHeight - window.innerHeight;

function syncScroll() {
  const el = document.documentElement;
  scrollStore.set({ p: progressFromScroll(window.scrollY, el.scrollHeight, window.innerHeight) });
}

function syncViewport() {
  viewportStore.set(viewportScene(window.innerWidth, window.innerHeight));
}

/** `?p=0.3` opens the museum at that scroll progress (handy for demos and screenshots). */
function jumpToRequestedProgress() {
  const p = Number(new URLSearchParams(window.location.search).get('p'));
  if (!Number.isFinite(p) || p <= 0) return;
  window.scrollTo({ top: Math.min(1, p) * maxScroll(), behavior: 'auto' });
}

/** `?oeuvre=accord-de-paris` opens that exhibit's panel (shareable link to one piece). */
function openRequestedExhibit() {
  const id = new URLSearchParams(window.location.search).get('oeuvre');
  if (id && EXHIBITS.some((e) => e.id === id)) dispatchFlight({ type: 'select', id, now: performance.now() });
}

function enterMuseum() {
  window.scrollTo({ top: SCENE.scroll.dropEnd * maxScroll(), behavior: reducedMotion() ? 'auto' : 'smooth' });
}

function NoWebGL() {
  return (
    <div className="no-webgl" role="status">
      <p>Votre navigateur n’affiche pas la 3D.</p>
      <a href="/visite">Ouvrir la visite accessible</a>
    </div>
  );
}

/** Drop styles for scroll progress p: the page rotates about its bottom edge, then fades into the mat. */
function applyDrop(stage: HTMLDivElement, page: HTMLDivElement, reduced: boolean) {
  const { p } = scrollStore.get();
  const opacity = landingOpacity(p, reduced);
  stage.style.perspective = `${viewportStore.get().f.toFixed(2)}px`;
  stage.style.visibility = opacity <= 0 ? 'hidden' : 'visible';
  page.style.transform = `rotateX(${reduced ? 0 : dropAngleDeg(p)}deg)`;
  page.style.opacity = String(opacity);
}

/** Ends each flight after SCENE.flight.ms, so the panel never waits on the 3D layer. */
function useFlightTimers(flight: FlightState) {
  useEffect(() => {
    if (flight.status !== 'flyingIn' && flight.status !== 'flyingOut') return;
    const event = flight.status === 'flyingIn' ? ({ type: 'arrived' } as const) : ({ type: 'returned' } as const);
    const wait = Math.max(0, SCENE.flight.ms - (performance.now() - flight.startedAt));
    const id = window.setTimeout(() => dispatchFlight(event), wait);
    return () => window.clearTimeout(id);
  }, [flight]);
}

/** The page under an open dialog doesn't scroll. */
function useScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const root = document.documentElement;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = '';
    };
  }, [locked]);
}

const closePanel = () => dispatchFlight({ type: 'close', now: performance.now() });

export default function MuseumPage() {
  const webgl = useSyncExternalStore(noopSubscribe, webglSnapshot, webglServerSnapshot);
  const stage = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const vitrineRef = useRef<HTMLDivElement>(null);
  const flight = useStore(flightStore);
  const exhibit = flight.status === 'idle' ? undefined : EXHIBITS.find((e) => e.id === flight.id);
  const onTurn = useCallback((delta: number) => spinStore.set((s) => s + delta), []);
  useFlightTimers(flight);
  useScrollLock(Boolean(exhibit));
  useVitrineDrag(vitrineRef, Boolean(exhibit));

  // The CSS perspective equals the camera's focal length and its origin is the vanishing point,
  // so the falling page's edges slide exactly along the road's lines.
  useEffect(() => {
    const reduced = reducedMotion();
    const apply = () => {
      if (stage.current && page.current) applyDrop(stage.current, page.current, reduced);
    };
    apply();
    const offScroll = scrollStore.subscribe(apply);
    const offViewport = viewportStore.subscribe(apply);
    return () => {
      offScroll();
      offViewport();
    };
  }, []);

  useEffect(() => {
    syncViewport();
    jumpToRequestedProgress();
    openRequestedExhibit();
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncViewport);
    window.addEventListener('resize', syncScroll);
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  return (
    <main className={exhibit ? 'museum museum--panel-open' : 'museum'}>
      <div className="museum-scroll" style={{ height: `${SCENE.scroll.lengthVh}vh` }} />
      {webgl === false && <NoWebGL />}
      {webgl && (
        <div className="museum-canvas" aria-hidden="true">
          <Scene />
        </div>
      )}
      <div ref={stage} className="landing" data-testid="landing-stage">
        <div ref={page} className="landing__tilt" data-testid="landing">
          <Landing onEnter={enterMuseum} />
        </div>
      </div>
      {exhibit && (
        <ExhibitPanel
          exhibit={exhibit}
          leaving={flight.status === 'flyingOut'}
          onClose={closePanel}
          onTurn={onTurn}
          vitrineRef={vitrineRef}
        />
      )}
      {webgl && <FlightLayer vitrineRef={vitrineRef} />}
    </main>
  );
}
