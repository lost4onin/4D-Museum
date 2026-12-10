import { useSyncExternalStore } from 'react';
import { createStore } from '@/lib/store';
import { on } from '@/lib/events';

export const VISITED_KEY = 'musee2046:visited';

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function parseVisited(raw: string | null): readonly string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** Ids of the works the visitor has opened, mirrored in localStorage. */
export const visitedStore = createStore<readonly string[]>([]);

export function loadVisited() {
  visitedStore.set(parseVisited(storage()?.getItem(VISITED_KEY) ?? null));
}

export function markVisited(id: string) {
  if (visitedStore.get().includes(id)) return;
  const next = [...visitedStore.get(), id];
  visitedStore.set(next);
  try {
    storage()?.setItem(VISITED_KEY, JSON.stringify(next));
  } catch {
    // Private mode: the list lives for this visit only.
  }
}

export function clearVisited() {
  visitedStore.set([]);
  try {
    storage()?.removeItem(VISITED_KEY);
  } catch {
    // Same as above.
  }
}

/** Records every opened work. Returns the unsubscribe. */
export function trackVisits(): () => void {
  loadVisited();
  return on('exhibit.opened', (e) => markVisited(e.id));
}

const EMPTY: readonly string[] = [];
export function useVisited(): readonly string[] {
  return useSyncExternalStore(visitedStore.subscribe, visitedStore.get, () => EMPTY);
}
