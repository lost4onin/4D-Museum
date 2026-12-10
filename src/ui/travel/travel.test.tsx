import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { museumEvents } from '@/lib/events';
import { SCENE } from '@/lib/scene/config';
import { TRAVEL } from '@/lib/travel/travel';
import { scrollStore } from '../stores';
import { TravelLayer } from './TravelLayer';
import {
  cameraStore,
  frameAt,
  hudYearStore,
  nearestWork,
  PLACED,
  resetTravel,
  skipTravel,
  startTravel,
  stopFor,
  STOP_M,
  travelStore,
} from './travelStore';

const last = PLACED.filter((p) => p.side !== 0).at(-1)!;
const final = PLACED.find((p) => p.side === 0)!;

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  resetTravel();
  scrollStore.set({ p: 0 });
  vi.restoreAllMocks();
});

describe('stopFor', () => {
  it('stops a few metres before a work, at the end of the walk for the final one', () => {
    expect(stopFor(PLACED[2].exhibit.id)).toBeCloseTo(PLACED[2].d - STOP_M);
    expect(stopFor(final.exhibit.id)).toBe(SCENE.scroll.walkEndD);
    expect(stopFor('nope')).toBeNull();
  });
});

describe('nearestWork', () => {
  it('names the entrance before the first work, then the work just ahead', () => {
    expect(nearestWork(-20)).toBe('entree');
    expect(nearestWork(PLACED[1].d - STOP_M)).toBe(PLACED[1].exhibit.id);
    expect(nearestWork(100)).toBe(final.exhibit.id);
  });
});

describe('startTravel', () => {
  it('glides on the spring for a short jump', () => {
    cameraStore.set({ d: PLACED[1].d - STOP_M });
    const tr = startTravel(PLACED[2].exhibit.id, 0);
    expect(tr?.plan.mode).toBe('spring');
  });

  it('turns a long jump into a voyage, then a cut within 3 s, and emits travel.started', () => {
    const seen = vi.fn();
    const off = museumEvents.on('travel.started', seen);
    cameraStore.set({ d: -5 });
    expect(startTravel(last.exhibit.id, 10_000)?.plan.mode).toBe('voyage');
    cameraStore.set({ d: 0 });
    expect(startTravel(last.exhibit.id, 11_000)?.plan.mode).toBe('cut');
    expect(seen).toHaveBeenCalledWith({ type: 'travel.started', from: 'entree', to: last.exhibit.id });
    off();
  });

  it('goes through navy to the final work', () => {
    cameraStore.set({ d: 0 });
    expect(startTravel(final.exhibit.id, 50_000)?.plan.tint).toBe('navy');
  });

  it('ignores unknown works', () => {
    expect(startTravel('nope')).toBeNull();
  });

  it('skips: swaps the scroll and clears the light', () => {
    cameraStore.set({ d: 0 });
    const tr = startTravel(last.exhibit.id, 90_000)!;
    skipTravel(tr.startedAt + 300);
    const now = travelStore.get()!;
    expect(now.swapped).toBe(true);
    expect(window.scrollTo).toHaveBeenCalled();
    expect(frameAt(now, tr.startedAt + 300 + TRAVEL.skipMs).done).toBe(true);
  });
});

describe('TravelLayer', () => {
  it('runs a travel to its end, opens the cartel and emits travel.done', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'performance'] });
    const onArrive = vi.fn();
    const done = vi.fn();
    const off = museumEvents.on('travel.done', done);
    render(<TravelLayer onArrive={onArrive} />);
    cameraStore.set({ d: 0 });
    act(() => {
      startTravel(last.exhibit.id);
    });
    expect(screen.getByText(`Voyage vers « ${last.exhibit.title} », ${last.exhibit.year}.`)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(Number(screen.getByTestId('travel-veil').style.opacity)).toBeCloseTo(TRAVEL.overlayMax);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(hudYearStore.get()).toBe(last.exhibit.year);
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    expect(onArrive).toHaveBeenCalledWith(last.exhibit.id);
    expect(done).toHaveBeenCalledWith({ type: 'travel.done', id: last.exhibit.id });
    expect(travelStore.get()).toBeNull();
    off();
    vi.useRealTimers();
  });

  it('skips on a key press', () => {
    render(<TravelLayer onArrive={() => {}} />);
    cameraStore.set({ d: 0 });
    act(() => {
      startTravel(last.exhibit.id, performance.now() - 100);
    });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
    });
    expect(travelStore.get()?.skippedAt).not.toBeNull();
  });
});
