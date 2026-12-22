'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EXHIBITS } from '@/content/exhibits';
import type { FlightState } from '@/lib/exhibit/flight';
import { SCENE } from '@/lib/scene/config';
import { viewportScene } from '@/lib/scene/projection';
import { dropAngleDeg, landingOpacity, progressFromScroll } from '@/lib/scroll/scroll';
import { hasWebGL } from '@/lib/webgl';
import { emit } from '@/lib/events';
import { oeuvreUrl } from '@/lib/oeuvreUrl';
import { shouldAutoOpenGuard } from '@/modules/guard/gate';
import { createPass, type VisitorPass } from '@/modules/guard/pass';
import { ExhibitPanel } from './ExhibitPanel';
import { guardSeen, loadPass, markGuardSeen, passStore, savePass } from './guard/passStore';
import { MiniPass } from './guard/VisitorPass';
import { Hud } from './Hud';
import { Landing } from './Landing';
import { LoadingSplash } from './LoadingSplash';
import { BRANDAK } from '@/content/brandak';
import { Illustration } from './Illustration';
import { GuestbookDialog } from './guestbook/GuestbookDialog';
import { useEnding } from './ending/useEnding';
import { CoachMarks } from './flow/CoachMarks';
import { closeDialog, openDialog, useActiveDialog } from './flow/dialogs';
import { Onboarding } from './Onboarding';
import { clearVisited, trackVisits } from './visited';
import { dispatchFlight, flightStore, reducedMotion, sceneReadyStore, scrollStore, spinStore, useStore, viewportStore } from './stores';
import { addSpin, useVitrineDrag } from './useVitrineDrag';
import { TravelLayer } from './travel/TravelLayer';
import { cameraStore, startTravel, travelStore } from './travel/travelStore';
import Link from 'next/link';

/** The Brandak splash fills the screen while the 3D chunk loads. */
const loadScene = () => import('@/museum/Scene');
const Scene = dynamic(loadScene, { ssr: false });
const FlightLayer = dynamic(() => import('@/museum/FlightLayer'), { ssr: false });
/** The loading card sits under the canvas, so it shows from the first scroll until the first frame is drawn. */
function SceneSplash() {
  const { ready } = useStore(sceneReadyStore);
  return ready ? null : <LoadingSplash />;
}

/** Dialogs are only mounted on demand: their code stays out of the first load and is fetched when the browser is idle. */
const GuardDialog = dynamic(() => import('./guard/GuardDialog').then((m) => m.GuardDialog), { ssr: false });
const MuseumMap = dynamic(() => import('./MuseumMap').then((m) => m.MuseumMap), { ssr: false });
const EndingCard = dynamic(() => import('./ending/EndingCard').then((m) => m.EndingCard), { ssr: false });

let webglCache: boolean | null = null;
const noopSubscribe = () => () => {};
const webglSnapshot = () => (webglCache ??= hasWebGL(document));
const webglServerSnapshot = () => null;

/** Runs `fn` when the browser is idle (a short timeout where requestIdleCallback is missing); returns the cancel. */
function whenIdle(fn: () => unknown): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(fn, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(fn, 1500);
  return () => window.clearTimeout(id);
}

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

/** A short status message at the bottom of the screen (same look as the hints); returns its cleanup. */
function showNotice(text: string): () => void {
  const el = document.createElement('div');
  el.className = 'coach coach--hall';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.appendChild(el);
  const t = window.setTimeout(() => el.remove(), 5000);
  return () => {
    window.clearTimeout(t);
    el.remove();
  };
}

/**
 * `?oeuvre=2015-odd-climat` (shareable link to one piece) travels to that work once the scene runs, then opens its
 * cartel: never a cartel over the landing.
 */
function openRequestedExhibit(): () => void {
  const id = new URLSearchParams(window.location.search).get('oeuvre');
  if (!id) return () => {};
  if (!EXHIBITS.some((e) => e.id === id)) return showNotice('�uvre introuvable');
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

/** How long after the drop settles the guard opens by itself. */
const GUARD_DELAY_MS = 1500;

/** Goes to another work: the open cartel closes, then the camera walks to it and its cartel opens. */
function goToWork(id: string) {
  dispatchFlight({ type: 'close', now: performance.now() });
  if (flightStore.get().status === 'idle') return visitExhibit(id);
  const off = flightStore.subscribe(() => {
    if (flightStore.get().status !== 'idle') return;
    off();
    visitExhibit(id);
  });
}

/** Opens the guard once, on entering the hall, unless another dialog is open. */
function useGuardAutoOpen(enabled: boolean, busy: boolean, open: () => void) {
  const state = useRef({ busy, open });
  useEffect(() => {
    state.current = { busy, open };
  }, [busy, open]);
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    const clear = () => {
      window.clearTimeout(timer);
      timer = undefined;
    };
    const check = () => {
      const ready = shouldAutoOpenGuard(scrollStore.get().p, SCENE.scroll.dropEnd, guardSeen(), state.current.busy);
      if (!ready) return clear();
      if (timer !== undefined) return;
      // The drop has settled: a beat later, the guard stops the visitor.
      timer = window.setTimeout(() => {
        timer = undefined;
        if (!shouldAutoOpenGuard(scrollStore.get().p, SCENE.scroll.dropEnd, guardSeen(), state.current.busy)) return;
        markGuardSeen();
        state.current.open();
      }, GUARD_DELAY_MS);
    };
    check();
    const off = scrollStore.subscribe(check);
    return () => {
      off();
      clear();
    };
  }, [enabled]);
}

export default function MuseumPage() {
  const webgl = useSyncExternalStore(noopSubscribe, webglSnapshot, webglServerSnapshot);
  const stage = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const vitrineRef = useRef<HTMLDivElement>(null);
  const flight = useStore(flightStore);
  const exhibit = flight.status === 'idle' ? undefined : EXHIBITS.find((e) => e.id === flight.id);
  const onTurn = useCallback((delta: number) => {
    spinStore.set((s) => s + delta);
    addSpin(delta);
  }, []);
  // One modal at a time: the dialog queue says which one is on screen, the others wait their turn.
  const active = useActiveDialog();
  const mapOpen = active === 'map';
  const helpOpen = active === 'help';
  const [guardConfig, setGuard] = useState<GuardState>(null);
  const guard = active === 'guard' ? guardConfig : null;
  const pass = useStore(passStore);
  const openGuard = useCallback(() => {
    setGuard({ autoStart: false });
    openDialog('guard');
    emit({ type: 'guard.started' });
  }, []);
  const replayGuard = useCallback(() => {
    // A visitor who already played goes straight to the first question; one who skipped sees the intro.
    const kind = passStore.get()?.kind;
    setGuard({ autoStart: kind !== undefined && kind !== 'none' });
    openDialog('guard', 'now');
    emit({ type: 'guard.started' });
  }, []);
  const closeGuard = useCallback(() => {
    const kind = passStore.get()?.kind;
    if (kind === undefined || kind === 'none') emit({ type: 'guard.skipped' });
    ensurePass();
    setGuard(null);
    closeDialog('guard');
  }, []);
  const keepPass = useCallback((p: VisitorPass) => savePass(p), []);
  const openMap = useCallback(() => {
    openDialog('map', 'now');
    emit({ type: 'map.opened' });
  }, []);
  const closeMap = useCallback(() => closeDialog('map'), []);
  const pick = useCallback((id: string) => {
    closeDialog('map');
    visitExhibit(id);
  }, []);
  const openHelp = useCallback(() => {
    openDialog('help', 'now');
    emit({ type: 'help.opened' });
  }, []);
  const closeHelp = useCallback(() => closeDialog('help'), []);
  const ending = useEnding(webgl === true, active !== null && active !== 'ending');
  const restart = useCallback(() => {
    ending.close();
    clearVisited();
    window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [ending]);
  const reviewGuard = useCallback(() => {
    ending.close();
    replayGuard();
  }, [ending, replayGuard]);
  const closeGuestbook = useCallback(() => {
    closeDialog('guestbook');
    if (ending.summary) openDialog('ending', 'now');
  }, [ending.summary]);
  const exhibitId = exhibit?.id;
  useFlightTimers(flight);
  useScrollLock(active !== null);
  const traveling = useStore(travelStore) !== null;
  useGuardAutoOpen(webgl === true, active !== null || traveling, openGuard);
  useEffect(loadPass, []);
  // The 3D chunk starts loading as soon as the page is interactive, not when the first scroll asks for it.
  useEffect(() => (webgl ? whenIdle(() => void loadScene().catch(() => undefined)) : undefined), [webgl]);
  useEffect(() => (webgl ? whenIdle(() => import('@/museum/FlightLayer').catch(() => undefined)) : undefined), [webgl]);
  useEffect(
    () =>
      whenIdle(() => {
        void import('./guard/GuardDialog').catch(() => undefined);
        void import('./MuseumMap').catch(() => undefined);
        void import('./ending/EndingCard').catch(() => undefined);
      }),
    [],
  );
  useEffect(() => trackVisits(), []);
  // A travel that has just landed writes its work into the address, so the link reproduces the place.
  useEffect(() => {
    let last: string | null = null;
    return travelStore.subscribe(() => {
      const tr = travelStore.get();
      if (tr) last = tr.id;
      else if (last) {
        window.history.replaceState(window.history.state, '', oeuvreUrl(window.location.href, last));
        last = null;
      }
    });
  }, []);
  // The cartel is a dialog like the others: it takes the turn when the visitor opens it.
  useEffect(() => {
    if (!exhibitId) return;
    const open = EXHIBITS.find((e) => e.id === exhibitId);
    openDialog('cartel', 'now');
    emit({ type: 'exhibit.opened', id: exhibitId, future: Boolean(open?.future), final: Boolean(open?.final) });
    // The address follows the visitor: a copied link reproduces the place.
    window.history.replaceState(window.history.state, '', oeuvreUrl(window.location.href, exhibitId));
    return () => {
      window.history.replaceState(window.history.state, '', oeuvreUrl(window.location.href, null));
      closeDialog('cartel');
      emit({ type: 'exhibit.closed', id: exhibitId });
    };
  }, [exhibitId]);
  useVitrineDrag(vitrineRef, Boolean(exhibit), exhibit?.id);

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

  // The closing card docks aside: the lit finale stays sharp behind it.
  return (
    <main className={active === null || active === 'ending' ? 'museum' : 'museum museum--panel-open'}>
      <div className="museum-scroll" style={{ height: `${SCENE.scroll.lengthVh}vh` }} />
      {webgl === false && <NoWebGL />}
      {webgl && (
        <div className="museum-canvas" aria-hidden="true">
          <SceneSplash />
          <Scene />
        </div>
      )}
      <div ref={stage} className="landing" data-testid="landing-stage">
        <div ref={page} className="landing__tilt" data-testid="landing">
          <Landing onEnter={enterMuseum} />
        </div>
      </div>
      {webgl && active === null && <Hud onOpenMap={openMap} onTravel={visitExhibit} pass={<MiniPass pass={pass} onOpen={replayGuard} />} />}
      {mapOpen && <MuseumMap onClose={closeMap} onPick={pick} onHelp={openHelp} />}
      {guard && <GuardDialog autoStart={guard.autoStart} onClose={closeGuard} onPass={keepPass} />}
      {helpOpen && <Onboarding onClose={closeHelp} />}
      {active === 'ending' && ending.summary && (
        <EndingCard
          ms={ending.summary.ms}
          seen={ending.summary.seen}
          total={EXHIBITS.length}
          onClose={ending.close}
          onReplayGuard={reviewGuard}
          onRestart={restart}
        />
      )}
      {active === 'guestbook' && <GuestbookDialog onClose={closeGuestbook} />}
      {webgl && <CoachMarks enabled />}
      {exhibit && (
        <ExhibitPanel
          exhibit={exhibit}
          leaving={flight.status === 'flyingOut'}
          onClose={closePanel}
          onTurn={onTurn}
          onGo={goToWork}
          vitrineRef={vitrineRef}
        />
      )}
      {webgl && <TravelLayer onArrive={arriveAt} />}
      {webgl && <FlightLayer vitrineRef={vitrineRef} />}
    </main>
  );
}
