import { ACHIEVEMENTS } from './definitions';
import { deriveEvents } from './derive';
import type { AchievementDef, AchievementEvent, AchievementState, Primitive, Progress, ReduceResult, Rule } from './types';

export const EMPTY_STATE: AchievementState = { v: 1, unlocked: {}, sets: {}, steps: {} };

export interface ReduceContext {
  /** Epoch ms, for unlock dates and the night-time rule. */
  now: number;
  defs?: readonly AchievementDef[];
}

type Fields = Record<string, unknown>;

const matches = (event: Fields, match: Record<string, Primitive> | undefined): boolean =>
  !match || Object.entries(match).every(([key, value]) => event[key] === value);

const atLeast = (event: Fields, min: Record<string, number> | undefined): boolean =>
  !min || Object.entries(min).every(([key, value]) => typeof event[key] === 'number' && (event[key] as number) >= value);

const listens = (on: readonly string[], event: AchievementEvent): boolean => on.includes(event.type);

/** Applies one (already derived) event to one achievement: the new state and whether it is earned. */
function step(def: AchievementDef, state: AchievementState, event: AchievementEvent, now: number): [AchievementState, boolean] {
  const fields = event as unknown as Fields;
  const rule: Rule = def.rule;
  switch (rule.kind) {
    case 'event':
      return [state, listens(rule.on, event) && matches(fields, rule.match) && atLeast(fields, rule.min)];
    case 'easter':
      return [state, event.type === 'easter.found' && event.id === rule.id];
    case 'hours': {
      const hour = new Date(now).getHours();
      return [state, listens(rule.on, event) && hour >= rule.from && hour < rule.to];
    }
    case 'distinct': {
      const value = fields[rule.field];
      if (!listens(rule.on, event) || !matches(fields, rule.match) || typeof value !== 'string') return [state, false];
      const seen = state.sets[def.id] ?? [];
      if (seen.includes(value)) return [state, false];
      const next = [...seen, value];
      return [{ ...state, sets: { ...state.sets, [def.id]: next } }, next.length >= rule.target];
    }
    case 'sequence': {
      const index = state.steps[def.id] ?? 0;
      if (!listens(rule.steps[index] ?? [], event)) return [state, false];
      return [{ ...state, steps: { ...state.steps, [def.id]: index + 1 } }, index + 1 >= rule.steps.length];
    }
    case 'all':
      return [state, false];
  }
}

/** Unlocks the platinum once every other achievement is earned. */
function platinumReady(def: AchievementDef, state: AchievementState, defs: readonly AchievementDef[]): boolean {
  return def.rule.kind === 'all' && defs.every((d) => d.id === def.id || d.id in state.unlocked);
}

/**
 * The achievements engine: `(state, event) → { state, unlocked[] }`. Pure: the same state and event always give the
 * same answer. An event that changes nothing returns the very same state object.
 */
export function reduce(state: AchievementState, event: AchievementEvent, ctx: ReduceContext): ReduceResult {
  const defs = ctx.defs ?? ACHIEVEMENTS;
  let next = state;
  const unlocked: string[] = [];
  const earn = (id: string) => {
    next = { ...next, unlocked: { ...next.unlocked, [id]: ctx.now } };
    unlocked.push(id);
  };

  for (const fact of deriveEvents(event)) {
    if (fact.type === 'achievement.unlocked') continue;
    for (const def of defs) {
      if (def.id in next.unlocked || def.rule.kind === 'all') continue;
      const [after, earned] = step(def, next, fact, ctx.now);
      next = after;
      if (earned) earn(def.id);
    }
  }
  for (const def of defs) {
    if (!(def.id in next.unlocked) && platinumReady(def, next, defs)) earn(def.id);
  }
  return { state: next, unlocked };
}

/** Where a counted achievement stands (« 9 / 16 »), or `undefined` when it has no counter. */
export function progressOf(
  def: AchievementDef,
  state: AchievementState,
  defs: readonly AchievementDef[] = ACHIEVEMENTS,
): Progress | undefined {
  const rule = def.rule;
  if (rule.kind === 'distinct') {
    const value = def.id in state.unlocked ? rule.target : Math.min(rule.target, state.sets[def.id]?.length ?? 0);
    return { value, target: rule.target };
  }
  if (rule.kind === 'all') {
    const others = defs.filter((d) => d.id !== def.id);
    return { value: others.filter((d) => d.id in state.unlocked).length, target: others.length };
  }
  return undefined;
}

export const unlockedCount = (state: AchievementState, defs: readonly AchievementDef[] = ACHIEVEMENTS): number =>
  defs.filter((d) => d.id in state.unlocked).length;
