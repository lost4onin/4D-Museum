import { describe, expect, it } from 'vitest';
import { checkSignals } from './integrity';
import type { BehaviourSignals } from './types';

const sig = (over: Partial<BehaviourSignals> = {}): BehaviourSignals => ({ ms: 6000, keystrokes: 22, pasted: false, edits: 1, length: 20, ...over });
const text = 'café froid, chargeur';

describe('checkSignals', () => {
  it('believes honest measurements, and answers without any', () => {
    expect(checkSignals({ raw: text, clean: text, signals: sig(), serverMs: 6500 })).toEqual([]);
    expect(checkSignals({ raw: text, clean: text, signals: undefined, serverMs: 10 })).toEqual([]);
  });

  it('refuses a length that does not match the text (the A3 length lie)', () => {
    const long = 'x'.repeat(400);
    expect(checkSignals({ raw: long, clean: long, signals: sig({ length: 1, keystrokes: 1 }), serverMs: 60_000 })).toContain('length');
  });

  it('allows the text to shrink when sanitising removes hidden characters', () => {
    const raw = 'caf\u200bé  froid\u200b, chargeur';
    const clean = 'café froid, chargeur';
    expect(checkSignals({ raw, clean, signals: sig({ length: raw.trim().length }), serverMs: 6500 })).toEqual([]);
  });

  it('refuses typing time longer than the server waited, but never punishes a slow network', () => {
    expect(checkSignals({ raw: text, clean: text, signals: sig({ ms: 9000 }), serverMs: 300 })).toContain('time');
    expect(checkSignals({ raw: text, clean: text, signals: sig({ ms: 4000 }), serverMs: 45_000 })).toEqual([]);
  });

  it('refuses impossible typing speed and absurd key counts', () => {
    const long = 'y'.repeat(200);
    expect(checkSignals({ raw: long, clean: long, signals: sig({ ms: 1000, keystrokes: 200, length: 200 }), serverMs: 1000 })).toContain('speed');
    expect(checkSignals({ raw: text, clean: text, signals: sig({ keystrokes: 5000 }), serverMs: 600_000 })).toContain('keys');
  });
});
