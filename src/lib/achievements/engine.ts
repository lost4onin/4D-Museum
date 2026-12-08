import { type EventBus, museumEvents } from '@/lib/events';
import { createStore, type Store } from '@/lib/store';
import { reduce } from './reducer';
import { loadState, saveState } from './storage';
import type { AchievementEvent, AchievementState } from './types';

export interface AchievementsEngine {
  state: Store<AchievementState>;
  /** Feeds a fact that is not on the bus (derived by the UI). */
  feed(event: AchievementEvent): void;
  stop(): void;
}

export interface EngineOptions {
  bus?: EventBus;
  now?: () => number;
  load?: () => AchievementState;
  save?: (state: AchievementState) => void;
}

/** Listens to the museum bus, runs the reducer, keeps the record, and announces each unlock with `achievement.unlocked`. */
export function startAchievements(options: EngineOptions = {}): AchievementsEngine {
  const bus = options.bus ?? museumEvents;
  const now = options.now ?? Date.now;
  const save = options.save ?? saveState;
  const state = createStore<AchievementState>((options.load ?? loadState)());

  const feed = (event: AchievementEvent) => {
    if (event.type === 'achievement.unlocked') return;
    const result = reduce(state.get(), event, { now: now() });
    if (result.state === state.get()) return;
    state.set(result.state);
    save(result.state);
    for (const id of result.unlocked) bus.emit({ type: 'achievement.unlocked', id });
  };

  const off = bus.onAny((event) => feed(event));
  return { state, feed, stop: off };
}
