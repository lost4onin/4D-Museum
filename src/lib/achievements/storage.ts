import { EMPTY_STATE } from './reducer';
import type { AchievementState } from './types';

/** The `v1` is the format of the data: bump it, and the old record is simply ignored. */
export const STORAGE_KEY = 'musee2046.achievements.v1';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

function pickNumbers(x: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (isRecord(x)) for (const [id, n] of Object.entries(x)) if (typeof n === 'number') out[id] = n;
  return out;
}

/** Keeps only well-formed entries, so a damaged record never breaks the museum. */
export function parseState(raw: string | null): AchievementState {
  if (!raw) return EMPTY_STATE;
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.v !== 1) return EMPTY_STATE;
    const unlocked = pickNumbers(data.unlocked);
    const steps = pickNumbers(data.steps);
    const sets: Record<string, string[]> = {};
    if (isRecord(data.sets))
      for (const [id, list] of Object.entries(data.sets))
        if (Array.isArray(list)) sets[id] = list.filter((x): x is string => typeof x === 'string');
    return { v: 1, unlocked, sets, steps };
  } catch {
    return EMPTY_STATE;
  }
}

export function loadState(store: Store | undefined = defaultStore()): AchievementState {
  try {
    return parseState(store?.getItem(STORAGE_KEY) ?? null);
  } catch {
    return EMPTY_STATE;
  }
}

export function saveState(state: AchievementState, store: Store | undefined = defaultStore()): void {
  try {
    store?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or a full disk: the achievements just last for this visit.
  }
}

function defaultStore(): Store | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
