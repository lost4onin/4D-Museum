import { describe, expect, it, vi } from 'vitest';
import { createBatcher, MAX_STRING, toWireEvent, type WireEvent } from './batcher';

const ev = (n: number): WireEvent => ({ type: 'a.b', at: n });

describe('toWireEvent', () => {
  it('flattens the event fields into small data', () => {
    expect(toWireEvent({ type: 'exhibit.opened', id: '2015-odd-climat', future: false, final: true }, 5, '/')).toEqual({
      type: 'exhibit.opened',
      at: 5,
      path: '/',
      data: { id: '2015-odd-climat', future: false, final: true },
    });
    expect(toWireEvent({ type: 'museum.entered' }, 1)).toEqual({ type: 'museum.entered', at: 1 });
    expect(toWireEvent({ type: 'museum.walked', year: Number.NaN }, 1)).toEqual({ type: 'museum.walked', at: 1 });
    const long = toWireEvent({ type: 'page.viewed', path: 'x'.repeat(300) }, 1, '/'.repeat(300));
    expect(long?.data?.path).toHaveLength(MAX_STRING);
    expect(long?.path).toHaveLength(MAX_STRING);
  });

  it('skips noisy events', () => {
    expect(toWireEvent({ type: 'exhibit.hovered', id: 'x' }, 1)).toBeNull();
  });
});

describe('createBatcher', () => {
  it('sends after the delay, in one batch', () => {
    vi.useFakeTimers();
    const send = vi.fn();
    const b = createBatcher({ send, flushMs: 1000 });
    b.push(ev(1));
    b.push(ev(2));
    expect(send).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(send).toHaveBeenCalledWith([ev(1), ev(2)], false);
    expect(b.size()).toBe(0);
    vi.useRealTimers();
  });

  it('sends at once when a batch is full, and splits a flush into batches', () => {
    const send = vi.fn();
    const timers: (() => void)[] = [];
    const b = createBatcher({ send, maxBatch: 2, setTimer: (fn) => timers.push(fn), clearTimer: () => {} });
    b.push(ev(1));
    b.push(ev(2));
    expect(send).toHaveBeenCalledTimes(1);
    b.push(ev(3));
    b.push(ev(4));
    b.push(ev(5));
    expect(send).toHaveBeenCalledTimes(2);
    b.flush(true);
    expect(send).toHaveBeenLastCalledWith([ev(5)], true);
    b.flush();
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('drops the oldest past the queue cap, and clears', () => {
    const send = vi.fn();
    const b = createBatcher({ send, maxBatch: 100, maxQueue: 3 });
    for (let i = 0; i < 5; i++) b.push(ev(i));
    expect(b.size()).toBe(3);
    b.flush();
    expect(send).toHaveBeenCalledWith([ev(2), ev(3), ev(4)], false);
    b.push(ev(9));
    b.clear();
    expect(b.size()).toBe(0);
  });
});
