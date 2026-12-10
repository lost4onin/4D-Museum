import { describe, expect, it, vi } from 'vitest';
import { LLMUnavailable, type ChatJSON } from '@/lib/llm';
import { OPENING, TACTICS, tacticById } from './questions';
import type { Judge } from './schema';
import { dropEcho, fallbackReaction, FALLBACK_NOTICE, JUDGE_TEMPERATURE, playTurn } from './turn';
import type { BehaviourSignals, Hit, Turn } from './types';

const typed = (text: string): BehaviourSignals => ({ ms: 6000, keystrokes: text.length, pasted: false, edits: 1, length: text.length });
const pasted = (text: string): BehaviourSignals => ({ ms: 500, keystrokes: 0, pasted: true, edits: 0, length: text.length });

/** A conversation with `answers` visitor answers, each followed by the next scripted question. */
interface Conversation {
  history: Turn[];
  fallbackAnnounced?: boolean;
}

function conversation(answers: string[], signals: (t: string) => BehaviourSignals | undefined = typed): Conversation {
  const history: Turn[] = [{ role: 'guard', text: OPENING.question, tactic: OPENING.id }];
  answers.forEach((text, i) => {
    history.push({ role: 'visitor', text, signals: signals(text) });
    if (i < answers.length - 1) history.push({ role: 'guard', text: TACTICS[i + 1].question, tactic: TACTICS[i + 1].id });
  });
  return { history };
}

/** One turn on a verified game: the guard turns' tactics become the token's tactic list. */
async function runGuardTurn(c: Conversation, chat: ChatJSON | null) {
  const tactics = c.history.flatMap((t) => (t.role === 'guard' && t.tactic ? [t.tactic] : []));
  const answers = c.history.filter((t) => t.role === 'visitor').length;
  const r = await playTurn(
    {
      history: c.history,
      tactics,
      readings: Array(answers - 1).fill(null),
      forged: Array(answers).fill([]),
      fallbackAnnounced: Boolean(c.fallbackAnnounced),
    },
    chat,
  );
  return { ...r, tactic: r.next?.id };
}

const judge = (j: Partial<Judge>): ChatJSON =>
  vi.fn(async () => ({ reply: 'Intéressant. Chat ou chien ?', suspicion: 50, clues: [], done: false, ...j })) as unknown as ChatJSON;

describe('runGuardTurn with the LLM judge', () => {
  it('relays the judge’s reply and announces the next tactic', async () => {
    const chat = judge({});
    const res = await runGuardTurn(conversation(['café froid chargeur']), chat);
    expect(res).toMatchObject({ reply: 'Intéressant. Chat ou chien ?', answers: 1, done: false, mode: 'llm' });
    expect(res.tactic).toBeDefined();
    expect(['three-words', 'callback']).not.toContain(res.tactic);
    const call = (chat as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(JSON.parse(call.messages[0].content).etat).toMatchObject({ reponse: 1, maximum: 8 });
    expect(call.maxTokens).toBe(600);
    expect(call.temperature).toBe(JUDGE_TEMPERATURE);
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

  it('replaces a reply that runs too long with its own line and the next question', async () => {
    const res = await runGuardTurn(conversation(['café']), judge({ reply: 'bla '.repeat(300) }));
    expect(res.reply).not.toContain('bla bla');
    expect(tacticById(res.tactic)?.variants.some((v) => res.reply.includes(v))).toBe(true);
  });

  it('smooths the judge across turns and keeps it near the signals', async () => {
    const answers = ['café froid', 'midi', 'chat', 'deux'];
    const c = conversation(answers);
    const r = await playTurn(
      { history: c.history, tactics: c.history.flatMap((t) => (t.tactic ? [t.tactic] : [])), readings: [10, 10, 10], forged: [[], [], [], []], fallbackAnnounced: false },
      judge({ suspicion: 100 }),
    );
    // One reading of 100 after three of 10: the average moves, it does not jump.
    expect(r.scores.llm).toBeLessThan(80);
    expect(r.reading).toBe(100);
  });
});

describe('runGuardTurn without the judge', () => {
  it('says so once, in character, then asks the next question in one of its wordings', async () => {
    const res = await runGuardTurn(conversation(['café froid']), null);
    expect(res.mode).toBe('fallback');
    expect(res.reply.startsWith(FALLBACK_NOTICE)).toBe(true);
    expect(tacticById(res.tactic)?.variants.some((v) => res.reply.includes(v))).toBe(true);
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
    expect(res.reply).toMatch(/frappe|clavier/);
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
    ['near-miss', 'Presque le bon compte'],
    ['slang', 'argot'],
    ['typos', 'Des fautes'],
    ['edits', 'hésité, puis corrigé'],
  ])('reacts to %s', (id, expected) => {
    expect(fallbackReaction([h(id)], 1, () => 0)).toContain(expected);
  });

  it('reacts to the strongest signal, or with a neutral line', () => {
    expect(fallbackReaction([h('slang', 5), h('pasted', 22)], 1, () => 0)).toContain('Collé');
    expect(fallbackReaction([], 0, () => 0)).toBe('Hmm. Je ne sais pas encore quoi en penser.');
    expect(fallbackReaction([], 0, () => 0.99)).toBe('On continue.');
  });

  it('varies its reactions from one game to the next', () => {
    const lines = new Set([0, 0.4, 0.8].map((r) => fallbackReaction([h('pasted')], 1, () => r)));
    expect(lines.size).toBeGreaterThan(1);
  });
});

describe('dropEcho', () => {
  it('drops a first sentence that parrots the visitor', () => {
    expect(dropEcho('Un vieux mug, un classique. Vous entendez quoi, là ?', 'un vieux mug')).toBe('Vous entendez quoi, là ?');
    expect(dropEcho('« jsp franchement », très mystérieux. Mer ou montagne ?', 'jsp franchement')).toBe('Mer ou montagne ?');
  });

  it('keeps a reply in the guard’s own words, or one with nothing left after the echo', () => {
    expect(dropEcho('Ça ne m’aide pas beaucoup. Mer ou montagne ?', 'un vieux mug')).toBe('Ça ne m’aide pas beaucoup. Mer ou montagne ?');
    expect(dropEcho('Un mug ?', 'un mug')).toBe('Un mug ?');
    expect(dropEcho('Bon. Et ensuite ?', 'ok')).toBe('Bon. Et ensuite ?');
  });
});

describe('fallbackReaction across a game', () => {
  const h = (id: string): Hit => ({ id, side: 'human', weight: 10, label: '' });

  it('never says the same line twice in a game', () => {
    const said: string[] = [];
    for (let i = 0; i < 4; i++) said.push(fallbackReaction([h('edits')], i, () => 0, said));
    expect(new Set(said).size).toBe(said.length);
  });
});
