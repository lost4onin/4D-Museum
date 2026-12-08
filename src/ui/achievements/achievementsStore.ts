import { createStore } from '@/lib/store';
import { EMPTY_STATE } from '@/lib/achievements/reducer';
import type { AchievementState } from '@/lib/achievements/types';

/** The visitor's record, mirrored from the engine so any component can read it. Empty until the browser has loaded it. */
export const achievementsStore = createStore<AchievementState>(EMPTY_STATE);

/** Whether the panel is open. The HUD button, the pages' button and the toast all set it. */
export const panelStore = createStore(false);

export const openAchievements = () => panelStore.set(true);
export const closeAchievements = () => panelStore.set(false);
