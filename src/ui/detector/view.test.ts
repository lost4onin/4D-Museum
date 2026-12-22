import { describe, expect, it } from 'vitest';
import type { AnalysisResult, Claim } from '@/modules/truth-lens/contract';
import { announcement, explainScore, LOADING_NOTE, LOADING_STAGES, numberedClaims, segments } from './view';

const claim = (start: number, end: number, verdict: Claim['verdict']): Claim => ({
  quote: 'q',
  start,
  end,
  kind: 'fait',
  verdict,
  confidence: 0.8,
  reason: 'r',
});

const base: AnalysisResult = {
  score: 25,
  band: 'trompeur',
  confidence: 0.74,
  criteria: [
    { id: 'faits', name: 'Plausibilité des faits', weight: 0.35, score: 11, explanation: 'e', evidence: [{ quote: 'La Lune', start: 0, end: 7 }] },
    { id: 'sources', name: 'Sources citées', weight: 0.65, score: 40, explanation: 'e', evidence: [] },
  ],
  claims: [claim(0, 7, 'faux')],
  uncertainties: [],
  tips: [],
  method: 'm',
  llmUsed: true,
};

describe('detector view helpers', () => {
  it('announces only the score and its band', () => {
    expect(announcement({ score: 25, band: 'trompeur' })).toBe('Score 25 sur 100, Trompeur');
  });

  it('lists what the analysis does without pretending to report progress', () => {
    expect(LOADING_STAGES.map((s) => s.label)).toEqual(['Lecture du texte', 'Relevé des affirmations', 'Calcul du score']);
    expect(LOADING_NOTE).toMatch(/ne signale pas son avancement/);
  });

  it('numbers claims in reading order', () => {
    expect(numberedClaims([claim(10, 12, 'faux'), claim(0, 3, 'etabli')]).map((c) => [c.start, c.n])).toEqual([
      [0, 1],
      [10, 2],
    ]);
    expect(numberedClaims()).toEqual([]);
  });

  it('cuts the text into plain and numbered highlights, skipping overlaps and bad offsets', () => {
    const text = 'La Lune est en fromage, dit-il.';
    const parts = segments(text, { ...base, claims: [claim(0, 7, 'faux'), claim(3, 9, 'douteux'), claim(15, 22, 'inverifiable'), claim(40, 50, 'faux')] });
    expect(parts).toEqual([
      { text: 'La Lune', band: 'trompeur', n: 1 },
      { text: ' est en ' },
      { text: 'fromage', band: 'incertain', n: 3 },
      { text: ', dit-il.' },
    ]);
    expect(parts.map((p) => p.text).join('')).toBe(text);
  });

  it('highlights the rules’ evidence, unnumbered, when there are no claims', () => {
    const parts = segments('La Lune.', { ...base, claims: undefined });
    expect(parts[0]).toEqual({ text: 'La Lune', band: 'trompeur' });
  });

  it('explains a capped score in plain words', () => {
    const lines = explainScore(base);
    expect(lines.join(' ')).toMatch(/ne consulte ni internet ni aucune base de données/);
    expect(lines.join(' ')).toMatch(/donne 30\u202F; une règle de prudence ramène le score à 25, parce qu’une affirmation est contredite/);
    expect(lines.at(-1)).toMatch(/^Confiance 74 %/);
  });

  it('explains a rules-only, uncapped or uncertain result', () => {
    const plain = explainScore({ ...base, llmUsed: false, claims: undefined, score: 30, band: 'incertain', confidence: 0.3 });
    expect(plain[0]).toMatch(/L’IA n’a pas répondu/);
    expect(plain).toContain('La moyenne pondérée des critères donne 30 sur 100.');
    expect(plain.at(-1)).toMatch(/Incertain/);
    expect(explainScore({ ...base, injection: true }).join(' ')).toMatch(/instructions adressées au détecteur/);
    expect(explainScore({ ...base, claims: [claim(0, 1, 'douteux')] }).join(' ')).toMatch(/une affirmation est douteuse/);
    expect(explainScore({ ...base, claims: [claim(0, 1, 'plausible')] }).join(' ')).toMatch(/aucune source n’est nommée/);
    expect(explainScore({ ...base, claims: undefined, llmUsed: false }).join(' ')).toMatch(/signaux d’alerte/);
  });
});
