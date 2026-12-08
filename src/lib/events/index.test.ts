import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEventBus, emit, on, onAny, type MuseumEvent } from './index';

describe('createEventBus', () => {
  it('delivers an event to the listeners of its type only', () => {
    const bus = createEventBus();
    const opened = vi.fn();
    const closed = vi.fn();
    bus.on('exhibit.opened', opened);
    bus.on('exhibit.closed', closed);

    bus.emit({ type: 'exhibit.opened', id: '2015-odd-climat', future: false, final: false });

    expect(opened).toHaveBeenCalledWith({ type: 'exhibit.opened', id: '2015-odd-climat', future: false, final: false });
    expect(closed).not.toHaveBeenCalled();
  });

  it('delivers every event to onAny listeners, after the typed ones', () => {
    const bus = createEventBus();
    const order: string[] = [];
    bus.onAny((event) => order.push(`any:${event.type}`));
    bus.on('map.opened', () => order.push('typed'));

    bus.emit({ type: 'map.opened' });
    bus.emit({ type: 'help.opened' });

    expect(order).toEqual(['typed', 'any:map.opened', 'any:help.opened']);
  });

  it('stops delivering once unsubscribed', () => {
    const bus = createEventBus();
    const typed = vi.fn();
    const any = vi.fn();
    const offTyped = bus.on('guard.started', typed);
    const offAny = bus.onAny(any);

    offTyped();
    offAny();
    offTyped(); // twice is harmless
    bus.emit({ type: 'guard.started' });

    expect(typed).not.toHaveBeenCalled();
    expect(any).not.toHaveBeenCalled();
  });

  it('keeps several listeners of one type and lets one unsubscribe during delivery', () => {
    const bus = createEventBus();
    const second = vi.fn();
    const off = bus.on('museum.walked', () => off());
    bus.on('museum.walked', second);

    bus.emit({ type: 'museum.walked', year: 2020 });
    bus.emit({ type: 'museum.walked', year: 2021 });

    expect(second).toHaveBeenCalledTimes(2);
  });

  it('reports a failing listener and still runs the others', () => {
    const onError = vi.fn();
    const bus = createEventBus({ onError });
    const after = vi.fn();
    const boom = new Error('boom');
    bus.on('easter.found', () => {
      throw boom;
    });
    bus.on('easter.found', after);

    const event: MuseumEvent = { type: 'easter.found', id: 'bbq' };
    bus.emit(event);

    expect(onError).toHaveBeenCalledWith(boom, event);
    expect(after).toHaveBeenCalledWith(event);
  });

  it('logs listener errors to the console by default', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bus = createEventBus();
    bus.onAny(() => {
      throw new Error('nope');
    });

    bus.emit({ type: 'museum.arrived' });

    expect(spy).toHaveBeenCalledWith('[events] a listener of "museum.arrived" failed', expect.any(Error));
    spy.mockRestore();
  });

  it('does nothing while disabled', () => {
    let enabled = false;
    const bus = createEventBus({ enabled: () => enabled });
    const listener = vi.fn();
    bus.onAny(listener);

    bus.emit({ type: 'guard.skipped' });
    enabled = true;
    bus.emit({ type: 'guard.skipped' });

    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('the museum bus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('emits in the browser through emit, on and onAny', () => {
    const typed = vi.fn();
    const any = vi.fn();
    const offTyped = on('detector.analysed', typed);
    const offAny = onAny(any);

    const event: MuseumEvent = { type: 'detector.analysed', band: 'fiable', score: 82, example: 'vaccins' };
    emit(event);
    offTyped();
    offAny();
    emit(event);

    expect(typed).toHaveBeenCalledTimes(1);
    expect(typed).toHaveBeenCalledWith(event);
    expect(any).toHaveBeenCalledTimes(1);
  });

  it('is a no-op without window (server rendering)', () => {
    const listener = vi.fn();
    const off = onAny(listener);
    vi.stubGlobal('window', undefined);

    emit({ type: 'page.viewed', path: '/' });

    expect(listener).not.toHaveBeenCalled();
    off();
  });
});
