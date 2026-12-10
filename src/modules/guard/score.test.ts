import { describe, expect, it } from 'vitest';
import { answerDelta, combineScores, isDecisive, normaliseSuspicion, signalScore } from './score';
import type { Hit } from './types';

const machine = (weight: number): Hit => ({ id: 'm', side: 'machine', weight, label: '' });
const human = (weight: number): Hit => ({ id: 'h', side: 'human', weight, label: '' });

describe('answerDelta', () => {
  it('is machine weights minus human weights', () => {
    expect(answerDelta([machine(22), human(8)])).toBe(14);
  });

  it('is capped at ±30 so one answer cannot decide alone', () => {
    expect(answerDelta([machine(22), machine(18), machine(12)])).toBe(30);
    expect(answerDelta([human(20), human(20)])).toBe(-30);
  });
});

describe('signalScore', () => {
  it('starts at 50 with no evidence', () => {
    expect(signalScore([])).toBe(50);
    expect(signalScore([[], []])).toBe(50);
  });

  it('accumulates over answers and stays within 0–100', () => {
    expect(signalScore([[machine(10)], [human(4)]])).toBe(56);
    expect(signalScore([[machine(30)], [machine(30)], [machine(30)], [machine(30)]])).toBe(100);
    expect(signalScore([[human(30)], [human(30)], [human(30)], [human(30)]])).toBe(0);
  });

  it('counts a repeated signal for less each time', () => {
    expect(signalScore([[machine(12)], [machine(12)], [machine(12)]])).toBe(72);
    expect(signalScore([[human(6)], [human(6)]])).toBe(41);
  });
});

describe('normaliseSuspicion', () => {
  it('reads 0–1 fractions as percentages', () => {
    expect(normaliseSuspicion(0.1)).toBe(10);
    expect(normaliseSuspicion(0.85)).toBe(85);
  });

  it('keeps 0–100 values and clamps the rest', () => {
    expect(normaliseSuspicion(1)).toBe(1);
    expect(normaliseSuspicion(72.4)).toBe(72);
    expect(normaliseSuspicion(140)).toBe(100);
    expect(normaliseSuspicion(-3)).toBe(0);
  });
});

describe('combineScores', () => {
  it('mixes 45 % signals with 55 % judge', () => {
    expect(combineScores(100, 0)).toBe(45);
    expect(combineScores(0, 100)).toBe(55);
    expect(combineScores(60, 80)).toBe(71);
  });

  it('falls back to the signals alone', () => {
    expect(combineScores(64, null)).toBe(64);
  });
});

describe('isDecisive', () => {
  it('needs 32 points away from 50', () => {
    expect(isDecisive(82)).toBe(true);
    expect(isDecisive(18)).toBe(true);
    expect(isDecisive(81)).toBe(false);
    expect(isDecisive(50)).toBe(false);
  });
});

describe('smoothSuspicion and boundLlm', () => {
  it('averages the judge across turns and skips missing readings', async () => {
    const { smoothSuspicion } = await import('./score');
    expect(smoothSuspicion([])).toBeNull();
    expect(smoothSuspicion([null, null])).toBeNull();
    expect(smoothSuspicion([80])).toBe(80);
    expect(smoothSuspicion([80, null, 40])).toBe(60);
    expect(smoothSuspicion([0.9])).toBe(90);
  });

  it('never lets an answer that gives orders lower the suspicion', async () => {
    const { smoothSuspicion } = await import('./score');
    expect(smoothSuspicion([95, 95, 0], [false, false, true])).toBe(95);
    expect(smoothSuspicion([0], [true])).toBe(50);
    expect(smoothSuspicion([20, 100], [false, true])).toBe(60);
  });

  it('keeps the judge within reach of the signals', async () => {
    const { boundLlm, LLM_BOUND } = await import('./score');
    expect(boundLlm(100, 0)).toBe(100 - LLM_BOUND);
    expect(boundLlm(0, 100)).toBe(LLM_BOUND);
    expect(boundLlm(50, 60)).toBe(60);
    expect(boundLlm(50, null)).toBeNull();
  });
});
