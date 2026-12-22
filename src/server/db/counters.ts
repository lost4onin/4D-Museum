import { type CounterStore, setCounterStore } from '@/server/security/store';
import type { Repository } from './types';

/**
 * The security helpers count rate limits, the daily LLM budget and the 429 pause through a
 * `CounterStore` (memory by default). With Postgres, the repository's `counter` table makes those
 * counts shared by every serverless instance, so limits survive cold starts and scale-out.
 */

export function counterStoreFor(repo: Repository): CounterStore {
  return {
    incr: (key, by, ttlMs, now) => repo.counterIncr(key, by, ttlMs, now),
    get: (key, now) => repo.counterGet(key, now),
    max: (key, value, ttlMs, now) => repo.counterMax(key, value, ttlMs, now),
  };
}

/** Plugs the repository's counters into the security limits when they are shared (Postgres or SQLite: any database, not the memory fallback). Returns whether it did. */
export function installSharedCounters(repo: Repository): boolean {
  if (repo.kind === 'memory') return false;
  setCounterStore(counterStoreFor(repo));
  return true;
}
