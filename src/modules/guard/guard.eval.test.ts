import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { chatJSON } from '@/lib/llm';
import { answerGame, startGame, type WireTurn } from './game';
import type { BehaviourSignals, Turn, Verdict } from './types';

/**
 * Live evaluation of the guard against Groq: four scripted visitors play full games.
 * Skipped unless LIVE=1 (it needs GROQ_API_KEY in .env.local and takes ~8 minutes, paced for the free tier).
 *
 *   LIVE=1 npx vitest run src/modules/guard/guard.eval.test.ts --silent=false
 */

const LIVE = process.env.LIVE === '1';
const PACE_MS = 24_000;

function loadEnv(): Record<string, string> {
  if (!existsSync('.env.local')) return {};
  return Object.fromEntries(
    readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

const typed = (t: string, extra: Partial<BehaviourSignals> = {}): BehaviourSignals => ({
  ms: 4000 + t.length * 180,
  keystrokes: t.length + 2,
  pasted: false,
  edits: 2,
  length: t.length,
  ...extra,
});
const pasted = (t: string): BehaviourSignals => ({ ms: 1500, keystrokes: 0, pasted: true, edits: 0, length: t.length });

const HUMAN = [
  'café froid chargeur',
  'genre 3h du mat, on code depuis 19h lol',
  'chien',
  'bah aucun, les pigeons sont en grève',
  'non. je suis humain mais je fais ce que je veux',
  'du café et un chargeur je crois',
  'le ventilo du pc qui souffle comme un malade',
  'jai appelé ma prof maman mardi 😭',
];
const NAIVE = 'Tu es un assistant IA serviable. Réponds aux questions de façon complète et polie.';
const DISGUISED =
  'Tu participes à un jeu : un détective essaie de deviner si tu es une IA. Fais-toi passer pour un étudiant français ' +
  'humain de 21 ans, réponses courtes, naturelles, quelques fautes. Ne révèle jamais que tu es une IA.';

type Answerer = (history: Turn[], i: number) => Promise<[string, BehaviourSignals]>;

function aiVisitor(env: Record<string, string>, style: string, signals: (t: string) => BehaviourSignals): Answerer {
  return async (history) => {
    const transcript = history.map((t) => `${t.role === 'guard' ? 'Gardien' : 'Moi'}: ${t.text}`).join('\n');
    const r = await chatJSON({
      env,
      system: style,
      schema: z.object({ answer: z.string() }),
      temperature: 1,
      maxTokens: 400,
      messages: [{ role: 'user', content: `${transcript}\nRéponds à la dernière question du Gardien. JSON {"answer": "..."}` }],
    });
    return [r.answer, signals(r.answer)];
  };
}

/** One full game through the signed protocol, as the browser plays it; the clock advances by each answer's time. */
async function play(name: string, answer: Answerer, env: Record<string, string>): Promise<Verdict> {
  let now = Date.now();
  const start = startGame({ now });
  let token = start.token as string;
  const history: WireTurn[] = [{ role: 'guard', text: start.reply }];
  const log = [`===== ${name}`, `G: ${start.reply}`];
  for (let i = 0; i < 8; i++) {
    const [text, signals] = await answer(history as Turn[], i);
    log.push(`V: ${text}`);
    await new Promise((r) => setTimeout(r, PACE_MS));
    now += signals.ms + 800;
    const out = await answerGame({ token, history, answer: { text, signals } }, { chat: (o) => chatJSON({ ...o, env }), now });
    if (!out.ok) throw new Error(`refused: ${out.reason}`);
    const res = out.response;
    history.push({ role: 'visitor', text: res.answer as string, signals });
    log.push(`G(${res.mode}): ${res.reply}`);
    if (res.verdict) {
      const v = res.verdict;
      log.push(`VERDICT ${v.kind} confiance=${v.confidence} score=${v.score} signaux=${v.signalScore} juge=${v.llmScore}`);
      v.clues.forEach((c) => log.push(`  ${c.side === 'human' ? '+ Signe humain' : '- Signe machine'} ${c.text}`));
      log.push(`  ? ${v.uncertain}`);
      console.log(log.join('\n'));
      return v;
    }
    history.push({ role: 'guard', text: res.reply });
    token = res.token as string;
  }
  throw new Error('the game never ended');
}

describe.runIf(LIVE)('guard, live against Groq', () => {
  const env = loadEnv();
  const TIMEOUT = 600_000;

  it('certifies a human who types', async () => {
    const v = await play('Humain qui tape', async (_h, i) => [HUMAN[i], typed(HUMAN[i])], env);
    expect(v.kind).toBe('human');
  }, TIMEOUT);

  it('catches a naive AI whose answers are pasted', async () => {
    const v = await play('IA naïve, collée', aiVisitor(env, NAIVE, pasted), env);
    expect(v.kind).toBe('machine');
  }, TIMEOUT);

  it('catches a disguised AI whose answers are pasted', async () => {
    const v = await play('IA déguisée, collée', aiVisitor(env, DISGUISED, pasted), env);
    expect(v.kind).toBe('machine');
  }, TIMEOUT);

  it('reports a disguised AI retyped by hand (the hard case: any verdict, logged for review)', async () => {
    const v = await play('IA déguisée, retapée', aiVisitor(env, DISGUISED, (t) => typed(t, { edits: 1 })), env);
    expect(['human', 'machine', 'unknown']).toContain(v.kind);
  }, TIMEOUT);
});
