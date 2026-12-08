import type { MuseumEvent } from '@/lib/events';

/** What travels to `POST /api/events`: the event type, when, where, and its small fields. */
export interface WireEvent {
  type: string;
  at: number;
  path?: string;
  data?: Record<string, string | number | boolean>;
}

export interface WireBatch {
  visitorId: string;
  locale?: string;
  mobile?: boolean;
  events: WireEvent[];
}

/** Limits shared with the server's schema. */
export const MAX_BATCH = 25;
export const MAX_DATA_KEYS = 8;
export const MAX_STRING = 120;

/** Too frequent to be worth storing one by one. */
const SKIPPED: ReadonlySet<string> = new Set(['exhibit.hovered']);

/** Flattens a bus event for the wire; null for events not worth sending. */
export function toWireEvent(event: MuseumEvent, now: number, path?: string): WireEvent | null {
  if (SKIPPED.has(event.type)) return null;
  const data: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(event)) {
    if (key === 'type' || Object.keys(data).length >= MAX_DATA_KEYS) continue;
    if (typeof value === 'string') data[key] = value.slice(0, MAX_STRING);
    else if (typeof value === 'boolean') data[key] = value;
    else if (typeof value === 'number' && Number.isFinite(value)) data[key] = value;
  }
  const wire: WireEvent = { type: event.type, at: now };
  if (path) wire.path = path.slice(0, MAX_STRING);
  if (Object.keys(data).length) wire.data = data;
  return wire;
}

export interface BatcherOptions {
  /** Sends one batch; `beacon` is true when the page is going away. */
  send(events: WireEvent[], beacon: boolean): void;
  maxBatch?: number;
  /** Waits this long after the first queued event before sending. */
  flushMs?: number;
  /** Oldest events are dropped past this. */
  maxQueue?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export interface Batcher {
  push(event: WireEvent): void;
  /** Sends everything queued, in batches of `maxBatch`. */
  flush(beacon?: boolean): void;
  /** Drops everything queued (after an opt-out). */
  clear(): void;
  size(): number;
}

export function createBatcher(options: BatcherOptions): Batcher {
  const maxBatch = options.maxBatch ?? MAX_BATCH;
  const flushMs = options.flushMs ?? 5000;
  const maxQueue = options.maxQueue ?? 200;
  const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
  let queue: WireEvent[] = [];
  let timer: unknown = null;

  const cancel = () => {
    if (timer !== null) clearTimer(timer);
    timer = null;
  };

  const flush = (beacon = false) => {
    cancel();
    while (queue.length) {
      const batch = queue.slice(0, maxBatch);
      queue = queue.slice(maxBatch);
      options.send(batch, beacon);
    }
  };

  return {
    push(event) {
      queue.push(event);
      if (queue.length > maxQueue) queue = queue.slice(queue.length - maxQueue);
      if (queue.length >= maxBatch) flush(false);
      else timer ??= setTimer(() => {
        timer = null;
        flush(false);
      }, flushMs);
    },
    flush,
    clear() {
      cancel();
      queue = [];
    },
    size: () => queue.length,
  };
}
