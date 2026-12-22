import { useSyncExternalStore } from 'react';
import type { Store } from '@/lib/store';

/**
 * Reads an external store. `serverValue` is what the server render and the hydration pass see (a store filled from the
 * browser must give its empty value here, or the markup differs); the real value follows right after hydration.
 */
export function useStoreValue<T>(store: Store<T>, serverValue?: T): T {
  return useSyncExternalStore(store.subscribe, store.get, serverValue === undefined ? store.get : () => serverValue);
}
