import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chatJSONWithMeta, type ChatJSON } from '@/lib/llm';
import { analyzeText, clearCache } from './analyze';
import { ADVERSARIAL, CASES, HOLDOUT, scoreRun } from './eval/cases';

/**
 * Live accuracy of the detector on the labelled cases, against Groq. Skipped unless LIVE=1; paced for the free tier.
 *
 *   LIVE=1 SET=all EVAL_OUT=eval.json npx vitest run src/modules/truth-lens/truthLens.eval.test.ts
 *   SET=tune | holdout | adversarial | all (default tune; HOLDOUT=1 is the old spelling of SET=holdout)
 *   RULES_ONLY=1        measures the rules alone (no LLM call, instant)
 *   PACE_MS=20000       pause between LLM calls (default 20 s)
 */

const LIVE = process.env.LIVE === '1';
const PACE_MS = Number(process.env.PACE_MS ?? 20_000);

const SETS = { tune: CASES, holdout: HOLDOUT, adversarial: ADVERSARIAL } as const;
type SetName = keyof typeof SETS;

function chosenSets(): SetName[] {
  const set = process.env.SET ?? (process.env.HOLDOUT === '1' ? 'holdout' : 'tune');
  if (set === 'all') return ['tune', 'holdout', 'adversarial'];
  return set in SETS ? [set as SetName] : ['tune'];
}

function loadEnv(): Record<string, string> {
  if (!existsSync('.env.local')) return {};
  return Object.fromEntries(
    readFileSync('.env.local', 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
  );
}

describe.runIf(LIVE)('truth lens, live accuracy', () => {
  it('scores the labelled cases', async () => {
    const env = { ...process.env, ...loadEnv() };
    let model: string | null = null;
    const chat: ChatJSON | null =
      process.env.RULES_ONLY === '1'
        ? null
        : async (o) => {
            const { data, meta } = await chatJSONWithMeta({ ...o, env, gate: null });
            model = meta.model;
            return data;
          };
    clearCache();
    const out: Record<string, unknown> = { date: new Date().toISOString(), mode: chat ? 'rules+llm' : 'rules', sets: {} };
    for (const name of chosenSets()) {
      const rows = [];
      for (const c of SETS[name]) {
        model = null;
        const r = await analyzeText(c.text, chat);
        rows.push({ id: c.id, expected: c.band, got: r.band, score: r.score, confidence: r.confidence, llm: r.llmUsed, model });
        if (chat) await new Promise((res) => setTimeout(res, PACE_MS));
      }
      (out.sets as Record<string, unknown>)[name] = { summary: scoreRun(rows), rows };
      expect(rows).toHaveLength(SETS[name].length);
      // Written after each set, so a long run that is cut short still leaves what it measured.
      if (process.env.EVAL_OUT) writeFileSync(process.env.EVAL_OUT, JSON.stringify(out, null, 2));
    }
  }, 3_600_000);
});
