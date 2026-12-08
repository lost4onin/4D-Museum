import type { MuseumEvent } from '@/lib/events';

export type Tier = 'bronze' | 'silver' | 'gold' | 'secret' | 'platinum';

/** Facts the engine understands: the museum's bus events plus a few the UI derives (see `derive.ts`). */
export type AchievementEvent =
  | MuseumEvent
  | { type: 'entrance.crossed' }
  | { type: 'entrance.idled' }
  | { type: 'scroll.end' }
  | { type: 'scroll.start' }
  | { type: 'keyboard.used' }
  | { type: 'travel.long'; span: number }
  | { type: 'page.missing'; path: string };

export type EventName = AchievementEvent['type'];
export type Primitive = string | number | boolean;

/** How an achievement is earned. Plain data, so the table can be read, tested and printed. */
export type Rule =
  /** One matching event. `match` compares fields for equality, `min` requires a number at least that big. */
  | { kind: 'event'; on: EventName[]; match?: Record<string, Primitive>; min?: Record<string, number> }
  /** `target` different values of `field` across matching events (progress is shown). */
  | { kind: 'distinct'; on: EventName[]; field: string; target: number; match?: Record<string, Primitive> }
  /** Events in order: each step is a list of events, any of which advances it. */
  | { kind: 'sequence'; steps: EventName[][] }
  /** An entry event while the local hour is in [from, to). */
  | { kind: 'hours'; on: EventName[]; from: number; to: number }
  /** An easter egg, announced with `easter.found { id }`. */
  | { kind: 'easter'; id: string }
  /** Every other achievement. */
  | { kind: 'all' };

export interface AchievementDef {
  id: string;
  name: string;
  /** Shown once earned. */
  description: string;
  /** Shown while locked. */
  hint: string;
  tier: Tier;
  /** Hidden ones show « ??? » and `hint` stays a riddle until they are earned. */
  hidden: boolean;
  rule: Rule;
}

export interface AchievementState {
  v: 1;
  /** id → epoch ms of the unlock. */
  unlocked: Record<string, number>;
  /** id → distinct values seen so far (distinct rules). */
  sets: Record<string, string[]>;
  /** id → steps done (sequence rules). */
  steps: Record<string, number>;
}

export interface ReduceResult {
  state: AchievementState;
  /** Ids unlocked by this event, in order. */
  unlocked: string[];
}

export interface Progress {
  value: number;
  target: number;
}
