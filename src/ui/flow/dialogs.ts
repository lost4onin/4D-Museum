import { createStore } from '@/lib/store';
import { useSyncExternalStore } from 'react';

/** Every modal of the museum. Only one is open at a time: the others wait their turn. */
export type DialogId = 'guard' | 'help' | 'map' | 'cartel' | 'achievements' | 'ending' | 'guestbook';

export interface DialogState {
  active: DialogId | null;
  queue: readonly DialogId[];
}

export const EMPTY_DIALOGS: DialogState = { active: null, queue: [] };

/** `wait`: open now if nothing is open, otherwise queue. `now`: replace the open one (the visitor asked for it). */
export type RequestMode = 'wait' | 'now';

export function requestDialog(state: DialogState, id: DialogId, mode: RequestMode = 'wait'): DialogState {
  if (state.active === id) return state;
  const queue = state.queue.filter((q) => q !== id);
  if (state.active === null || mode === 'now') return { active: id, queue };
  return { active: state.active, queue: [...queue, id] };
}

/** Closes `id` (if open, the next queued dialog opens) or drops it from the queue. */
export function releaseDialog(state: DialogState, id: DialogId): DialogState {
  if (state.active !== id) {
    return state.queue.includes(id) ? { ...state, queue: state.queue.filter((q) => q !== id) } : state;
  }
  const [next, ...rest] = state.queue;
  return { active: next ?? null, queue: rest };
}

export const dialogStore = createStore<DialogState>(EMPTY_DIALOGS);

export const openDialog = (id: DialogId, mode: RequestMode = 'wait') => dialogStore.set((s) => requestDialog(s, id, mode));
export const closeDialog = (id: DialogId) => dialogStore.set((s) => releaseDialog(s, id));
export const resetDialogs = () => dialogStore.set(EMPTY_DIALOGS);

/** The dialog that is open now, or null. */
export function useActiveDialog(): DialogId | null {
  return useSyncExternalStore(dialogStore.subscribe, () => dialogStore.get().active, () => null);
}
