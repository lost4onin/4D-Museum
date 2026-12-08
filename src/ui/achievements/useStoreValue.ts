import { useSyncExternalStore } from 'react';
import type { Store } from '@/lib/store';

/** Reads an external store; the server and the first client render see the same snapshot. */
export function useStoreValue<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
