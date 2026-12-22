import type { Band } from '@/modules/truth-lens/contract';

/**
 * Facts the museum reports as they happen. The scene and the UI emit them;
 * achievements, telemetry and easter eggs subscribe. Emitters never know who listens.
 */
export type MuseumEvent =
  | { type: 'museum.entered' }
  | { type: 'museum.walked'; year: number }
  | { type: 'exhibit.hovered'; id: string }
  | { type: 'exhibit.opened'; id: string; future: boolean; final: boolean }
  | { type: 'exhibit.closed'; id: string }
  | { type: 'exhibit.spun'; id: string; turns: number }
  | { type: 'map.opened' }
  | { type: 'travel.started'; from: string; to: string }
  | { type: 'travel.done'; id?: string }
  | { type: 'museum.arrived' }
  | { type: 'visit.ended'; ms: number; seen: number }
  | { type: 'guard.started' }
  | { type: 'guard.answered'; n: number }
  | { type: 'guard.verdict'; kind: 'human' | 'machine' | 'unknown'; confidence: number }
  | { type: 'guard.skipped' }
  | { type: 'detector.analysed'; band: Band; score: number; example?: string }
  | { type: 'page.viewed'; path: string }
  | { type: 'achievement.unlocked'; id: string }
  | { type: 'easter.found'; id: string }
  | { type: 'help.opened' }
  | { type: 'visite.opened'; id?: string }
  | { type: 'mcp.page.viewed' }
  | { type: 'guestbook.signed' };

export type MuseumEventType = MuseumEvent['type'];

/** The event of one type, e.g. `EventOf<'exhibit.opened'>`. */
export type EventOf<T extends MuseumEventType> = Extract<MuseumEvent, { type: T }>;

export type Listener<E> = (event: E) => void;
export type Unsubscribe = () => void;

export interface EventBus {
  emit(event: MuseumEvent): void;
  on<T extends MuseumEventType>(type: T, listener: Listener<EventOf<T>>): Unsubscribe;
  onAny(listener: Listener<MuseumEvent>): Unsubscribe;
}

export interface EventBusOptions {
  /** Whether emitting does anything. The default bus only runs in the browser. */
  enabled?: () => boolean;
  /** Where a failing listener's error goes, so one bad subscriber never breaks the others. */
  onError?: (error: unknown, event: MuseumEvent) => void;
}

const reportError = (error: unknown, event: MuseumEvent): void => {
  console.error(`[events] a listener of "${event.type}" failed`, error);
};

/** A small synchronous emitter. Listeners run in subscription order, typed listeners before `onAny` ones. */
export function createEventBus(options: EventBusOptions = {}): EventBus {
  const enabled = options.enabled ?? (() => true);
  const onError = options.onError ?? reportError;
  const byType = new Map<MuseumEventType, Set<Listener<MuseumEvent>>>();
  const any = new Set<Listener<MuseumEvent>>();

  const run = (listeners: Iterable<Listener<MuseumEvent>>, event: MuseumEvent): void => {
    // A copy, so a listener may unsubscribe (or subscribe) while the event is delivered.
    for (const listener of [...listeners]) {
      try {
        listener(event);
      } catch (error) {
        onError(error, event);
      }
    }
  };

  return {
    emit(event) {
      if (!enabled()) return;
      const typed = byType.get(event.type);
      if (typed) run(typed, event);
      run(any, event);
    },
    on(type, listener) {
      let set = byType.get(type);
      if (!set) {
        set = new Set();
        byType.set(type, set);
      }
      const entry = listener as Listener<MuseumEvent>;
      set.add(entry);
      return () => {
        set.delete(entry);
      };
    },
    onAny(listener) {
      any.add(listener);
      return () => {
        any.delete(listener);
      };
    },
  };
}

/** The museum's bus. Without `window` (server rendering) emitting is a no-op, so no listener leaks across requests. */
export const museumEvents: EventBus = createEventBus({
  enabled: () => typeof window !== 'undefined',
});

export const emit: EventBus['emit'] = (event) => museumEvents.emit(event);
export const on: EventBus['on'] = (type, listener) => museumEvents.on(type, listener);
export const onAny: EventBus['onAny'] = (listener) => museumEvents.onAny(listener);
