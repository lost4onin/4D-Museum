import { describe, expect, it } from 'vitest';
import type { Clue, Hit } from './types';
import { buildVerdict, confidence, fallbackClosing, pickClues, signalClues, uncertainty, verdictKind } from './verdict';

const hit = (id: string, side: Hit['side'], weight: number, label: string): Hit => ({ id, side, weight, label });

describe('verdictKind', () => {
  it('splits the score at 38 and 62', () => {
    expect(verdictKind(62)).toBe('machine');
    expect(verdictKind(61)).toBe('unknown');
    expect(verdictKind(39)).toBe('unknown');
    expect(verdictKind(38)).toBe('human');
  });
});

describe('confidence', () => {
  it('grows with the distance from 50 and with more answers', () => {
    expect(confidence('machine', 80, 5)).toBe(77);
    expect(confidence('machine', 80, 8)).toBe(82);
    expect(confidence('human', 10, 5)).toBe(86);
  });

  it('stays between 50 and 96 for a firm verdict', () => {
    expect(confidence('machine', 100, 8)).toBe(96);
    expect(confidence('human', 50, 5)).toBe(50);
  });

  it('stays between 40 and 60 for "Indéterminé"', () => {
    expect(confidence('unknown', 50, 5)).toBe(60);
    expect(confidence('unknown', 60, 5)).toBe(50);
    expect(confidence('unknown', 100, 5)).toBe(40);
  });
});

describe('signalClues', () => {
  it('quotes the turn, strongest first', () => {
    const clues = signalClues([[hit('edits', 'human', 8, '3 corrections en cours de frappe.')], [hit('pasted', 'machine', 22, 'Réponse collée, 0 frappe.')]]);
    expect(clues).toEqual([
      { side: 'machine', text: 'Tour 2 : réponse collée, 0 frappe.' },
      { side: 'human', text: 'Tour 1 : 3 corrections en cours de frappe.' },
    ]);
  });

  it('groups a repeated signal with a plural label', () => {
    const p = hit('pasted', 'machine', 22, 'Réponse collée, 0 frappe.');
    expect(signalClues([[p], [], [p], [p]])).toEqual([{ side: 'machine', text: 'Tours 1, 3 et 4 : réponses collées, sans frappe.' }]);
  });

  it('keeps the first label for signals without a plural form', () => {
    const e = hit('em-dash', 'machine', 6, 'Un tiret cadratin.');
    expect(signalClues([[e], [e]])[0].text).toBe('Tours 1 et 2 : un tiret cadratin.');
  });
});

describe('pickClues', () => {
  const s = (side: Clue['side'], text: string): Clue => ({ side, text });

  it('keeps 2 to 4 clues, both sides when possible, "pour" first', () => {
    const signal = [s('machine', 'm1'), s('machine', 'm2'), s('human', 'h1')];
    const judge = [s('machine', 'j1'), s('human', 'j2'), s('human', 'j3')];
    expect(pickClues(signal, judge)).toEqual([s('human', 'h1'), s('human', 'j2'), s('machine', 'm1'), s('machine', 'j1')]);
  });

  it('drops duplicates and works with the signals alone', () => {
    expect(pickClues([s('human', 'a'), s('human', 'a'), s('human', 'b')], [])).toEqual([s('human', 'a'), s('human', 'b')]);
  });

  it('uses the judge when no signal fired', () => {
    expect(pickClues([], [s('machine', 'j1'), s('human', 'j2'), s('machine', 'j3')])).toEqual([
      s('human', 'j2'),
      s('machine', 'j1'),
      s('machine', 'j3'),
    ]);
  });
});

describe('uncertainty', () => {
  const base = { answers: 6, pastedAnswers: 0, signalScore: 50, llmScore: 50, mode: 'llm' as const };

  it('always admits that a short game is weak evidence', () => {
    expect(uncertainty(base)).toBe(
      '6 réponses, c’est peu. Un humain peut coller un texte, et une IA bien guidée peut faire des fautes exprès.',
    );
  });

  it('mentions mixed pasting, disagreement and the missing judge', () => {
    const text = uncertainty({ answers: 5, pastedAnswers: 2, signalScore: 90, llmScore: 20, mode: 'fallback' });
    expect(text).toContain('peut-être un humain qui s’est fait aider');
    expect(text).toContain('ne sont pas d’accord');
    expect(text).toContain('analyse de style était indisponible');
  });

  it('says nothing about pasting when every answer was pasted', () => {
    expect(uncertainty({ ...base, pastedAnswers: 6 })).not.toContain('fait aider');
  });
});

describe('fallbackClosing', () => {
  it('has a line for each verdict, with the clue when given', () => {
    expect(fallbackClosing('human')).toContain('Je vous ai à l’œil');
    expect(fallbackClosing('machine', { side: 'machine', text: 'Tour 2 : réponse collée.' })).toContain('Tour 2 : réponse collée.');
    expect(fallbackClosing('unknown')).toContain('indéterminé');
  });
});

describe('buildVerdict', () => {
  const input = {
    score: 80,
    signalScore: 90,
    llmScore: 72,
    answers: 6,
    pastedAnswers: 6,
    signalClues: [{ side: 'machine' as const, text: 'Tours 1 à 6 : réponses collées.' }],
    judgeClues: [{ side: 'machine' as const, text: 'Tournures de notice.' }],
    mode: 'llm' as const,
  };

  it('uses the judge’s closing for the verdict reached', () => {
    const v = buildVerdict({ ...input, closings: { machine: '  Bip bip.  ', human: 'Bienvenue.' } });
    expect(v).toMatchObject({ kind: 'machine', confidence: 79, closing: 'Bip bip.', answers: 6, score: 80 });
    expect(v.clues).toHaveLength(2);
  });

  it('writes its own closing when the judge gave none', () => {
    const v = buildVerdict(input);
    expect(v.closing).toContain('Verdict : machine suspectée.');
    expect(v.closing).toContain('réponses collées');
  });
});
