'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import type { FlightState } from '@/lib/exhibit/flight';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { dropAngleDeg, landingOpacity, progressFromScroll } from '@/lib/scroll/scroll';
import { hasWebGL } from '@/lib/webgl';
import { shouldAutoOpenGuard } from '@/modules/guard/gate';
import { createPass, type VisitorPass } from '@/modules/guard/pass';
import { ExhibitPanel } from './ExhibitPanel';
import { GuardDialog } from './guard/GuardDialog';
import { guardSeen, loadPass, markGuardSeen, passStore, savePass } from './guard/passStore';
import { MiniPass } from './guard/VisitorPass';
import { Hud } from './Hud';
import { Landing } from './Landing';
import { BRANDAK } from '@/content/brandak';
import { Illustration } from './Illustration';
import { MuseumMap } from './MuseumMap';
import { Onboarding, useOnboarding } from './Onboarding';
import { dispatchFlight, flightStore, reducedMotion, scrollStore, spinStore, useStore, viewportStore } from './stores';
import { useVitrineDrag } from './useVitrineDrag';
import { TravelLayer } from './travel/TravelLayer';
import { cameraStore, startTravel, travelStore } from './travel/travelStore';
import Link from 'next/link';

/** The Brandak splash fills the screen while the 3D chunk loads. */
const Scene = dynamic(() => import('@/museum/Scene'), { ssr: false, loading: () => <div className="museum-splash" /> });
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

/**
 * `?oeuvre=accord-de-paris` (shareable link to one piece) travels to that work once the scene runs, then opens its
 * cartel: never a cartel over the landing.
 */
function openRequestedExhibit(): () => void {
  const id = new URLSearchParams(window.location.search).get('oeuvre');
  if (!id || !EXHIBITS.some((e) => e.id === id)) return () => {};
  if (cameraStore.get()) {
    startTravel(id);
    return () => {};
  }
  const off = cameraStore.subscribe(() => {
    if (!cameraStore.get()) return;
    off();
    startTravel(id);
  });
  return off;
}

function enterMuseum() {
  window.scrollTo({ top: SCENE.scroll.dropEnd * maxScroll(), behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** Without WebGL the accessible visit opens by itself; the link stays for browsers that block the redirect. */
function NoWebGL() {
  useEffect(() => {
    if (!navigator.userAgent.includes('jsdom')) window.location.replace('/visite');
  }, []);
  return (
    <div className="no-webgl" role="status">
      <Illustration src={BRANDAK.empty.offline} size={200} />
      <p>Votre navigateur n’affiche pas la 3D.</p>
      <Link href="/visite">Ouvrir la visite accessible</Link>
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

/** Travels to a work (map, timeline, previous/next): a glide or a « voyage »; the travel layer opens its cartel. */
function visitExhibit(id: string) {
  startTravel(id);
}

/** A travel has arrived: the work's cartel opens. */
const arriveAt = (id: string) => dispatchFlight({ type: 'select', id, now: performance.now() });

/** Leaving the guard without a verdict still gives a pass: « Visiteur non contrôlé ». */
function ensurePass() {
  if (!passStore.get()) savePass(createPass('none', null));
}

type GuardState = { autoStart: boolean } | null;

/** Opens the guard once, on entering the hall, unless another dialog is open. */
function useGuardAutoOpen(enabled: boolean, busy: boolean, open: () => void) {
  const state = useRef({ busy, open });
  useEffect(() => {
    state.current = { busy, open };
  }, [busy, open]);
  useEffect(() => {
    if (!enabled) return;
    const check = () => {
      if (shouldAutoOpenGuard(scrollStore.get().p, SCENE.scroll.dropEnd, guardSeen(), state.current.busy)) {
        markGuardSeen();
        state.current.open();
      }
    };
    check();
    return scrollStore.subscribe(check);
  }, [enabled]);
}

export default function MuseumPage() {
  const webgl = useSyncExternalStore(noopSubscribe, webglSnapshot, webglServerSnapshot);
  const stage = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const vitrineRef = useRef<HTMLDivElement>(null);
  const flight = useStore(flightStore);
  const exhibit = flight.status === 'idle' ? undefined : EXHIBITS.find((e) => e.id === flight.id);
  const onTurn = useCallback((delta: number) => spinStore.set((s) => s + delta), []);
  const [mapOpen, setMapOpen] = useState(false);
  const [guard, setGuard] = useState<GuardState>(null);
  const pass = useStore(passStore);
  const openGuard = useCallback(() => setGuard({ autoStart: false }), []);
  const replayGuard = useCallback(() => {
    // A visitor who already played goes straight to the first question; one who skipped sees the intro.
    const kind = passStore.get()?.kind;
    setGuard({ autoStart: kind !== undefined && kind !== 'none' });
  }, []);
  const closeGuard = useCallback(() => {
    ensurePass();
    setGuard(null);
  }, []);
  const keepPass = useCallback((p: VisitorPass) => savePass(p), []);
  const openMap = useCallback(() => setMapOpen(true), []);
  const closeMap = useCallback(() => setMapOpen(false), []);
  const pick = useCallback((id: string) => {
    setMapOpen(false);
    visitExhibit(id);
  }, []);
  const [helpOpen, closeHelp] = useOnboarding(webgl !== true || Boolean(exhibit) || mapOpen);
  useFlightTimers(flight);
  useScrollLock(Boolean(exhibit) || mapOpen || helpOpen || Boolean(guard));
  const traveling = useStore(travelStore) !== null;
  useGuardAutoOpen(webgl === true, Boolean(exhibit) || mapOpen || Boolean(guard) || traveling, openGuard);
  useEffect(loadPass, []);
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
    const offRequest = openRequestedExhibit();
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncViewport);
    window.addEventListener('resize', syncScroll);
    return () => {
      offRequest();
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  return (
    <main className={exhibit || mapOpen || helpOpen || guard ? 'museum museum--panel-open' : 'museum'}>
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
      {webgl && !exhibit && <Hud onOpenMap={openMap} onTravel={visitExhibit} pass={<MiniPass pass={pass} onOpen={replayGuard} />} />}
      {mapOpen && <MuseumMap onClose={closeMap} onPick={pick} />}
      {guard && <GuardDialog autoStart={guard.autoStart} onClose={closeGuard} onSkip={closeGuard} onPass={keepPass} />}
      {/* The guard stands at the entrance: the help waits until it has closed. */}
      {helpOpen && !guard && !mapOpen && !exhibit && <Onboarding onClose={closeHelp} />}
      {exhibit && (
        <ExhibitPanel
          exhibit={exhibit}
          leaving={flight.status === 'flyingOut'}
          onClose={closePanel}
          onTurn={onTurn}
          vitrineRef={vitrineRef}
        />
      )}
      {webgl && <TravelLayer onArrive={arriveAt} />}
      {webgl && <FlightLayer vitrineRef={vitrineRef} />}
    </main>
  );
}
