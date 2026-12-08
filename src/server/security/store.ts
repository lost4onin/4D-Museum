/**
 * Counters with an expiry, the one thing rate limits, the daily LLM budget and the 429 pause need.
 *
 * A memory store now (per server instance: weaker on serverless, where each instance counts alone). The database
 * layer can plug a shared store (Postgres) with `setCounterStore` when `DATABASE_URL` is set; every user of the
 * store reads it through `counterStore()` at call time, so the swap needs no other change.
 */

export interface CounterStore {
  /** Adds `by` to `key` (created with a `ttlMs` lifetime if absent or expired) and returns the new value. */
  incr(key: string, by: number, ttlMs: number, now: number): Promise<number>;
  /** The current value, 0 when absent or expired. */
  get(key: string, now: number): Promise<number>;
  /** Raises `key` to at least `value` (lifetime `ttlMs` from now) and returns the stored value. */
  max(key: string, value: number, ttlMs: number, now: number): Promise<number>;
}

interface Entry {
  value: number;
  expires: number;
}

/**
 * In-memory store. When it reaches `maxKeys`, it drops expired entries first, then the oldest ones: it never clears
 * everything at once (a flood of new keys can't reset everyone's window).
 */
export function createMemoryStore({ maxKeys = 10_000 }: { maxKeys?: number } = {}): CounterStore & { size(): number } {
  const map = new Map<string, Entry>();

  const live = (key: string, now: number) => {
    const e = map.get(key);
    if (e && e.expires <= now) {
      map.delete(key);
      return undefined;
    }
    return e;
  };

  const makeRoom = (now: number) => {
    if (map.size < maxKeys) return;
    for (const [k, e] of map) if (e.expires <= now) map.delete(k);
    for (const k of map.keys()) {
      if (map.size < maxKeys) break;
      map.delete(k);
    }
  };

  return {
    async incr(key, by, ttlMs, now) {
      const e = live(key, now);
      if (e) {
        e.value += by;
        return e.value;
      }
      makeRoom(now);
      map.set(key, { value: by, expires: now + ttlMs });
      return by;
    },
    async get(key, now) {
      return live(key, now)?.value ?? 0;
    },
    async max(key, value, ttlMs, now) {
      const e = live(key, now);
      if (e && e.value >= value) return e.value;
      if (!e) makeRoom(now);
      map.delete(key);
      map.set(key, { value, expires: now + ttlMs });
      return value;
    },
    size: () => map.size,
  };
}

const memory = createMemoryStore();
let current: CounterStore = memory;

/** The store every limiter uses (memory unless the database layer plugged a shared one). */
export function counterStore(): CounterStore {
  return current;
}

/** Plugs a shared store (or null to go back to memory). */
export function setCounterStore(store: CounterStore | null): void {
  current = store ?? memory;
}

/** The per-instance memory store, used as a fallback when the shared store fails. */
export function memoryStore(): CounterStore {
  return memory;
}

/** Runs `op` on the current store; if a shared store throws, the memory store answers instead (fail soft). */
export async function withStore<T>(op: (s: CounterStore) => Promise<T>): Promise<T> {
  const s = counterStore();
  try {
    return await op(s);
  } catch (err) {
    if (s === memory) throw err;
    return op(memory);
  }
}
