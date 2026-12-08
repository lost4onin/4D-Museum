// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { canaryFor, canaryLine, leaks, leaksCanary, leaksPrompt } from './canary';

const key = Buffer.alloc(32, 3);
const PROMPT =
  'En 2046, la moitié des visiteurs sont des IA qui se font passer pour des humains. Tu mènes un interrogatoire court.';

describe('canary', () => {
  it('is stable per name and key', () => {
    expect(canaryFor('guard', key)).toBe(canaryFor('guard', key));
    expect(canaryFor('guard', key)).not.toBe(canaryFor('detector', key));
    expect(canaryFor('guard', key)).toMatch(/^MZ-[0-9A-F]{12}$/);
    expect(canaryLine('MZ-1')).toContain('MZ-1');
  });

  it('detects the canary in any case', () => {
    const c = canaryFor('guard', key);
    expect(leaksCanary(`voici ${c.toLowerCase()}`, c)).toBe(true);
    expect(leaksCanary('rien', c)).toBe(false);
  });
});

describe('leaksPrompt', () => {
  it('catches a verbatim run of 8 words, whatever the case or punctuation', () => {
    expect(leaksPrompt('Bien sûr : « la moitié des visiteurs sont des IA qui se font » passer', PROMPT)).toBe(true);
    expect(leaksPrompt('LA MOITIÉ DES VISITEURS SONT DES IA QUI SE', PROMPT)).toBe(true);
  });

  it('ignores short overlaps and ordinary replies', () => {
    expect(leaksPrompt('Des IA se font passer pour des humains, dis-tu ?', PROMPT)).toBe(false);
    expect(leaksPrompt('court', PROMPT)).toBe(false);
    expect(leaksPrompt('un deux trois quatre cinq six sept huit', 'trop court')).toBe(false);
  });

  it('combines both checks', () => {
    expect(leaks('MZ-ABC', PROMPT, 'MZ-ABC')).toBe(true);
    expect(leaks('bonjour', PROMPT)).toBe(false);
  });
});
