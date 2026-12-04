import { describe, expect, it } from 'vitest';
import {
  answeredTactics,
  askedTactics,
  MAX_ANSWERS,
  MIN_ANSWERS,
  nextTactic,
  OPENING,
  pickOpening,
  TACTICS,
  tacticById,
  type Rand,
} from './questions';
import type { Turn } from './types';

/** A deterministic sequence of "random" numbers, to replay a game. */
const seq = (...values: number[]): Rand => {
  let i = 0;
  return () => values[i++ % values.length];
};

/** Plays a whole game's questions with the given randomness. */
function game(rand: Rand): string[] {
  const opening = pickOpening(rand);
  const history: Turn[] = [{ role: 'guard', text: opening.question, tactic: opening.id }];
  for (let answers = 1; answers < MAX_ANSWERS; answers++) {
    history.push({ role: 'visitor', text: 'réponse' });
    const next = nextTactic(answers, history, rand);
    if (!next) break;
    history.push({ role: 'guard', text: next.question, tactic: next.id });
  }
  return history.filter((t) => t.role === 'guard').map((t) => `${t.tactic}|${t.text}`);
}

describe('questions', () => {
  it('has more questions than a game can ask, each worded several ways', () => {
    expect(TACTICS.length).toBeGreaterThan(MAX_ANSWERS);
    expect(MIN_ANSWERS).toBe(5);
    expect(new Set(TACTICS.map((t) => t.id)).size).toBe(TACTICS.length);
    for (const t of TACTICS) expect(t.variants.length).toBeGreaterThanOrEqual(3);
  });

  it('always opens on "three words", in a random wording', () => {
    expect(OPENING.id).toBe('three-words');
    const first = pickOpening(() => 0);
    const last = pickOpening(() => 0.99);
    expect(first.id).toBe('three-words');
    expect(first.question).not.toBe(last.question);
    for (const v of OPENING.variants) expect(v.toLowerCase()).toContain('trois mots');
  });

  it('never asks the same question twice, nor the opening again, and stops at the eighth answer', () => {
    const asked = game(Math.random).map((q) => q.split('|')[0]);
    expect(asked).toHaveLength(MAX_ANSWERS);
    expect(new Set(asked).size).toBe(asked.length);
    expect(asked.filter((id) => id === 'three-words')).toHaveLength(1);
    expect(nextTactic(MAX_ANSWERS)).toBeUndefined();
  });

  it('only checks the visitor’s memory once there is something to recall', () => {
    for (const r of [0, 0.3, 0.6, 0.99]) {
      const ids = game(() => r).map((q) => q.split('|')[0]);
      expect(ids.indexOf('callback') === -1 || ids.indexOf('callback') >= 3).toBe(true);
    }
  });

  it('plays two games differently', () => {
    expect(game(seq(0.1, 0.7, 0.4))).not.toEqual(game(seq(0.8, 0.2, 0.55)));
  });

  it('finds tactics by id and lists those already asked', () => {
    expect(tacticById('fast')?.maxWords).toBe(2);
    expect(tacticById(undefined)).toBeUndefined();
    expect([...askedTactics([{ role: 'guard', text: 'q', tactic: 'fast' }, { role: 'visitor', text: 'a' }])]).toEqual(['fast']);
  });

  it('pairs each answer with the question just before it', () => {
    expect(
      answeredTactics([
        { role: 'guard', text: 'q1', tactic: 'three-words' },
        { role: 'visitor', text: 'a1' },
        { role: 'guard', text: 'q2', tactic: 'here-now' },
        { role: 'visitor', text: 'a2' },
        { role: 'visitor', text: 'a3' },
      ]),
    ).toEqual(['three-words', 'here-now', undefined]);
  });
});
