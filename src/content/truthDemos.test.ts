import { describe, expect, it } from 'vitest';
import { MAX_TEXT_LENGTH } from '@/modules/truth-lens/contract';
import { DEMOS, findDemo } from './truthDemos';

describe('detector examples', () => {
  it('are named after their topic, never after the expected answer', () => {
    expect(DEMOS.map((d) => d.label)).toEqual(['Article sur l’énergie solaire', 'Message sur le Wi-Fi à l’école', 'Annonce d’une batterie']);
    for (const d of DEMOS) {
      expect(d.label).not.toMatch(/fiable|trompeur|douteux|incertain|vérifier|faux|vrai/i);
      expect(d.text.length).toBeLessThanOrEqual(MAX_TEXT_LENGTH);
      expect(d.text).toBe(d.text.trim());
    }
    expect(new Set(DEMOS.map((d) => d.id)).size).toBe(DEMOS.length);
  });

  it('carry no canned result: they go through the real engine', () => {
    for (const d of DEMOS) expect(Object.keys(d).sort()).toEqual(['id', 'label', 'text']);
  });

  it('are recognised only when the id and the exact text match', () => {
    const [d] = DEMOS;
    expect(findDemo(d.id, `  ${d.text}\n`)).toBe(d);
    expect(findDemo(d.id, `${d.text} modifié`)).toBeNull();
    expect(findDemo('inconnu', d.text)).toBeNull();
    expect(findDemo(42, d.text)).toBeNull();
  });
});
