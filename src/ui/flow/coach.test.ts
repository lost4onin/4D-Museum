import { beforeEach, describe, expect, it } from 'vitest';
import { coachCopy, coachSeen, columnIsUp, markCoach, resetCoach } from './coach';

describe('coach marks', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetCoach();
  });

  it('has pointer-aware copy', () => {
    expect(coachCopy('click', false)).toBe('Cliquez une œuvre pour l’examiner');
    expect(coachCopy('click', true)).toBe('Touchez une œuvre pour l’examiner');
    expect(coachCopy('drag', true)).toBe('Faites glisser pour la tourner');
  });

  it('shows each mark once', () => {
    expect(coachSeen('scroll')).toBe(false);
    markCoach('scroll');
    resetCoach();
    expect(coachSeen('scroll')).toBe(true);
  });

  it('says when the first column is up', () => {
    expect(columnIsUp(0, 40)).toBe(false);
    expect(columnIsUp(25, 40)).toBe(true);
    expect(columnIsUp(60, 40)).toBe(false);
  });
});
