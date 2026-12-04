import { describe, expect, it, vi } from 'vitest';
import { LLMUnavailable, type ChatJSON } from '@/lib/llm';
import { OPENING, TACTICS } from './questions';
import type { GuardRequest, Judge } from './schema';
import { fallbackReaction, FALLBACK_NOTICE, runGuardTurn } from './turn';
import type { BehaviourSignals, Hit, Turn } from './types';

const typed = (text: string): BehaviourSignals => ({ ms: 6000, keystrokes: text.length, pasted: false, edits: 1, length: text.length });
const pasted = (text: string): BehaviourSignals => ({ ms: 500, keystrokes: 0, pasted: true, edits: 0, length: text.length });

/** A conversation with `answers` visitor answers, each followed by the next scripted question. */
function conversation(answers: string[], signals: (t: string) => BehaviourSignals | undefined = typed): GuardRequest {
  const history: Turn[] = [{ role: 'guard', text: OPENING.question, tactic: OPENING.id }];
  answers.forEach((text, i) => {
    history.push({ role: 'visitor', text, signals: signals(text) });
    if (i < answers.length - 1) history.push({ role: 'guard', text: TACTICS[i + 1].question, tactic: TACTICS[i + 1].id });
  });
  return { history };
}

const judge = (j: Partial<Judge>): ChatJSON =>
  vi.fn(async () => ({ reply: 'Intéressant. Chat ou chien ?', suspicion: 50, clues: [], done: false, ...j })) as unknown as ChatJSON;

describe('runGuardTurn with the LLM judge', () => {
  it('relays the judge’s reply and announces the next tactic', async () => {
    const chat = judge({});
    const res = await runGuardTurn(conversation(['café froid chargeur']), chat);
    expect(res).toEqual({ reply: 'Intéressant. Chat ou chien ?', answers: 1, done: false, mode: 'llm', tactic: 'here-now' });
    const call = (chat as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(call.messages[0].content).toContain('ÉTAT : réponse 1 sur 8');
    expect(call.maxTokens).toBe(600);
  });

  it('never ends before the fifth answer, whatever the judge says', async () => {
    const res = await runGuardTurn(conversation(['a', 'b', 'c', 'd'], pasted), judge({ suspicion: 100, done: true }));
    expect(res.done).toBe(false);
  });

  it('ends at five answers on decisive evidence, with the judge’s closing', async () => {
    const answers = ['Un ordinateur portable.', 'Midi.', 'Chat.', 'Aucun.', 'Je suis humain.'];
    const chat = judge({
      suspicion: 95,
      clues: [{ side: 'machine', text: 'Tout est collé.' }],
      closings: { machine: 'Bip. Entrez quand même.', human: 'x', unknown: 'y' },
    });
    const res = await runGuardTurn(conversation(answers, pasted), chat);
    expect(res.done).toBe(true);
    expect(res.reply).toBe('Bip. Entrez quand même.');
    expect(res.verdict).toMatchObject({ kind: 'machine', llmScore: 95, signalScore: 100, answers: 5 });
    expect(res.verdict?.clues.map((c) => c.text)).toContain('Tout est collé.');
    expect(res.tactic).toBeUndefined();
  });

  it('lets the judge end at six answers when the evidence is not decisive', async () => {
    const answers = ['café', 'midi', 'chat', 'deux', 'non', 'café'];
    expect((await runGuardTurn(conversation(answers.slice(0, 5)), judge({ done: true }))).done).toBe(false);
    expect((await runGuardTurn(conversation(answers), judge({ done: true }))).done).toBe(true);
  });

  it('always ends at the eighth answer', async () => {
    const res = await runGuardTurn(conversation(Array.from({ length: 8 }, () => 'bof')), judge({ suspicion: 50 }));
    expect(res.done).toBe(true);
    expect(res.verdict?.answers).toBe(8);
  });

  it('cuts a reply that runs too long', async () => {
    const res = await runGuardTurn(conversation(['café']), judge({ reply: 'bla '.repeat(300) }));
    expect(res.reply.length).toBeLessThanOrEqual(520);
    expect(res.reply.endsWith('…')).toBe(true);
  });
});

describe('runGuardTurn without the judge', () => {
  it('says so once, in character, then asks the scripted question', async () => {
    const res = await runGuardTurn(conversation(['café froid']), null);
    expect(res.mode).toBe('fallback');
    expect(res.reply.startsWith(FALLBACK_NOTICE)).toBe(true);
    expect(res.reply).toContain(TACTICS[1].question);
  });

  it('does not repeat the notice once the client showed it', async () => {
    const res = await runGuardTurn({ ...conversation(['café froid']), fallbackAnnounced: true }, null);
    expect(res.reply.startsWith(FALLBACK_NOTICE)).toBe(false);
  });

  it('carries on when the LLM is unavailable', async () => {
    const chat = vi.fn(async () => {
      throw new LLMUnavailable('rate limited');
    }) as unknown as ChatJSON;
    const res = await runGuardTurn(conversation(['café froid']), chat);
    expect(res.mode).toBe('fallback');
  });

  it('decides from the signals alone, and says so', async () => {
    const res = await runGuardTurn(conversation(Array.from({ length: 5 }, () => 'Il est important de noter que je suis humain.'), pasted), null);
    expect(res.done).toBe(true);
    expect(res.verdict?.kind).toBe('machine');
    expect(res.verdict?.llmScore).toBeNull();
    expect(res.verdict?.uncertain).toContain('analyse de style était indisponible');
    expect(res.reply).toContain('Verdict : machine suspectée.');
  });

  it('treats answers without measurements as keyboard-less', async () => {
    const res = await runGuardTurn(conversation(['café'], () => undefined), null);
    expect(res.reply).toContain('Pas une seule frappe');
  });
});

describe('fallbackReaction', () => {
  const h = (id: string, weight = 10): Hit => ({ id, side: 'machine', weight, label: '' });

  it.each([
    ['pasted', 'Collé, sans une seule frappe'],
    ['too-fast', 'plus vite que mon ombre'],
    ['ai-phrase', 'notice de grille-pain'],
    ['markdown', 'liste à puces'],
    ['ignored-length', 'dissertation'],
    ['near-miss', 'Presque le bon nombre'],
    ['slang', 'argot'],
    ['typos', 'Des fautes'],
    ['edits', 'hésité et corrigé'],
  ])('reacts to %s', (id, expected) => {
    expect(fallbackReaction([h(id)], 1)).toContain(expected);
  });

  it('reacts to the strongest signal, or with a neutral line', () => {
    expect(fallbackReaction([h('slang', 5), h('pasted', 22)], 1)).toContain('Collé');
    expect(fallbackReaction([], 0)).toBe('Noté.');
    expect(fallbackReaction([], 3)).toBe('Je garde ça pour plus tard.');
  });
});
