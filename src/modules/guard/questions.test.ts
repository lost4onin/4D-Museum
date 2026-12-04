import { describe, expect, it } from 'vitest';
import { answeredTactics, MAX_ANSWERS, MIN_ANSWERS, nextTactic, OPENING, TACTICS, tacticById } from './questions';

describe('questions', () => {
  it('has one tactic per possible answer, opening on "exactly three words"', () => {
    expect(TACTICS).toHaveLength(MAX_ANSWERS);
    expect(MIN_ANSWERS).toBe(5);
    expect(OPENING.id).toBe('three-words');
    expect(OPENING.question).toContain('exactement trois mots');
    expect(new Set(TACTICS.map((t) => t.id)).size).toBe(TACTICS.length);
  });

  it('gives the next question until the eighth answer', () => {
    expect(nextTactic(1)?.id).toBe('here-now');
    expect(nextTactic(7)?.id).toBe('memory');
    expect(nextTactic(8)).toBeUndefined();
  });

  it('finds tactics by id', () => {
    expect(tacticById('fast')?.maxWords).toBe(2);
    expect(tacticById(undefined)).toBeUndefined();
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
