import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEventBus } from '@/lib/events';
import {
  getOptOut,
  getVisitorId,
  hasGlobalPrivacyControl,
  isOptedOut,
  OPT_OUT_KEY,
  setOptOut,
  startTelemetry,
  telemetryHeaders,
  VISITOR_KEY,
} from './index';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function setGpc(value: boolean | undefined) {
  Object.defineProperty(navigator, 'globalPrivacyControl', { value, configurable: true });
}

beforeEach(() => {
  localStorage.clear();
  setGpc(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('privacy choices', () => {
  it('makes one random visitor id and keeps it', () => {
    const id = getVisitorId();
    expect(id).toMatch(UUID);
    expect(getVisitorId()).toBe(id);
    localStorage.setItem(VISITOR_KEY, 'tampered');
    expect(getVisitorId()).not.toBe('tampered');
    expect(getVisitorId(null)).toBeNull();
    const failing = { getItem: () => { throw new Error('blocked'); }, setItem: () => {}, removeItem: () => {} };
    expect(getVisitorId(failing)).toBeNull();
    expect(getOptOut(failing)).toBe(false);
    expect(() => setOptOut(true, { ...failing, setItem: () => { throw new Error('x'); } })).not.toThrow();
  });

  it('falls back to getRandomValues when randomUUID is missing', () => {
    vi.stubGlobal('crypto', { getRandomValues: (b: Uint8Array) => b.fill(255) });
    expect(getVisitorId()).toMatch(UUID);
  });

  it('remembers the opt-out, announces it, and honours GPC', () => {
    const heard = vi.fn();
    window.addEventListener('musee:privacy', heard);
    expect(isOptedOut()).toBe(false);
    setOptOut(true);
    expect(localStorage.getItem(OPT_OUT_KEY)).toBe('1');
    expect(isOptedOut()).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
    setOptOut(false);
    expect(getOptOut()).toBe(false);
    setGpc(true);
    expect(hasGlobalPrivacyControl()).toBe(true);
    expect(isOptedOut()).toBe(true);
    expect(hasGlobalPrivacyControl({})).toBe(false);
    window.removeEventListener('musee:privacy', heard);
  });

  it('builds the headers for API calls', () => {
    const headers = telemetryHeaders();
    expect(headers['x-visitor']).toMatch(UUID);
    expect(headers['x-musee-optout']).toBeUndefined();
    setOptOut(true);
    expect(telemetryHeaders()['x-musee-optout']).toBe('1');
  });
});

describe('startTelemetry', () => {
  it('batches bus events and sends them with fetch', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);
    const bus = createEventBus();
    const t = startTelemetry({ bus, flushMs: 10 });
    bus.emit({ type: 'museum.entered' });
    bus.emit({ type: 'exhibit.hovered', id: 'x' });
    t.track({ type: 'page.viewed', at: 1, path: '/' });
    t.flush();
    expect(fetch).toHaveBeenCalledOnce();
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/events');
    const body = JSON.parse(String(init.body));
    expect(body.visitorId).toMatch(UUID);
    expect(body.events.map((e: { type: string }) => e.type)).toEqual(['museum.entered', 'page.viewed']);
    expect(init.keepalive).toBe(true);
    t.stop();
  });

  it('uses sendBeacon when the page goes away, and fetch if the beacon is refused', () => {
    const beacon = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { value: beacon, configurable: true });
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal('fetch', fetch);
    const bus = createEventBus();
    const t = startTelemetry({ bus });
    bus.emit({ type: 'map.opened' });
    window.dispatchEvent(new Event('pagehide'));
    expect(beacon).toHaveBeenCalledOnce();
    expect((beacon.mock.calls[0] as unknown[])[1]).toBeInstanceOf(Blob);

    beacon.mockReturnValue(false);
    bus.emit({ type: 'map.opened' });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(fetch).toHaveBeenCalledOnce();
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    t.stop();
  });

  it('sends nothing after an opt-out, or with GPC', () => {
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal('fetch', fetch);
    const bus = createEventBus();
    const t = startTelemetry({ bus });
    bus.emit({ type: 'map.opened' });
    setOptOut(true); // clears the queue
    bus.emit({ type: 'map.opened' });
    t.flush();
    setOptOut(false);
    setGpc(true);
    bus.emit({ type: 'map.opened' });
    t.flush();
    expect(fetch).not.toHaveBeenCalled();
    t.stop();
  });

  it('stops listening when stopped', () => {
    const fetch = vi.fn(async () => new Response(null));
    vi.stubGlobal('fetch', fetch);
    const bus = createEventBus();
    const t = startTelemetry({ bus });
    t.stop();
    bus.emit({ type: 'map.opened' });
    t.flush();
    expect(fetch).not.toHaveBeenCalled();
  });
});
