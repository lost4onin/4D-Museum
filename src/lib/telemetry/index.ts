import { type EventBus, museumEvents } from '@/lib/events';
import { createBatcher, toWireEvent, type WireBatch, type WireEvent } from './batcher';
import { getVisitorId, isOptedOut, PRIVACY_EVENT } from './privacy';

export * from './privacy';
export { toWireEvent, createBatcher, type WireEvent, type WireBatch } from './batcher';

/**
 * Browser telemetry: listens to the museum's event bus, batches what happens, and sends it to
 * `POST /api/events` (with `sendBeacon` when the page goes away). Nothing is sent when the
 * visitor opted out or the browser sends Global Privacy Control.
 */

export const EVENTS_ENDPOINT = '/api/events';

export interface TelemetryOptions {
  bus?: EventBus;
  endpoint?: string;
  win?: Window;
  flushMs?: number;
}

export interface Telemetry {
  /** Records one fact that is not on the bus (e.g. a page view). */
  track(event: WireEvent): void;
  flush(): void;
  stop(): void;
}

function isMobile(win: Window): boolean {
  try {
    return win.matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export function startTelemetry(options: TelemetryOptions = {}): Telemetry {
  const win = options.win ?? window;
  const bus = options.bus ?? museumEvents;
  const endpoint = options.endpoint ?? EVENTS_ENDPOINT;

  const send = (events: WireEvent[], beacon: boolean) => {
    const visitorId = getVisitorId();
    if (!visitorId || isOptedOut()) return;
    const batch: WireBatch = { visitorId, locale: win.navigator.language, mobile: isMobile(win), events };
    const body = JSON.stringify(batch);
    // text/plain keeps the beacon a "simple" request (no preflight); the server parses it as JSON.
    if (beacon && typeof win.navigator.sendBeacon === 'function') {
      const queued = win.navigator.sendBeacon(endpoint, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
      if (queued) return;
    }
    void win
      .fetch(endpoint, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } })
      .catch(() => {});
  };

  const batcher = createBatcher({ send, flushMs: options.flushMs });
  const push = (event: WireEvent | null) => {
    if (event && !isOptedOut()) batcher.push(event);
  };

  const unsubscribe = bus.onAny((event) => push(toWireEvent(event, Date.now(), win.location.pathname)));
  const onHide = () => batcher.flush(true);
  const onVisibility = () => {
    if (win.document.visibilityState === 'hidden') batcher.flush(true);
  };
  const onPrivacy = () => {
    if (isOptedOut()) batcher.clear();
  };
  win.addEventListener('pagehide', onHide);
  win.document.addEventListener('visibilitychange', onVisibility);
  win.addEventListener(PRIVACY_EVENT, onPrivacy);

  return {
    track: push,
    flush: () => batcher.flush(false),
    stop() {
      unsubscribe();
      win.removeEventListener('pagehide', onHide);
      win.document.removeEventListener('visibilitychange', onVisibility);
      win.removeEventListener(PRIVACY_EVENT, onPrivacy);
      batcher.flush(true);
    },
  };
}
