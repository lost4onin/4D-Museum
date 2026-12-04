import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chatJSON, type ChatJSON } from '@/lib/llm';
import { analyzeText, clearCache } from './analyze';
import { CASES, HOLDOUT, scoreRun } from './eval/cases';

/**
 * Live accuracy of the detector on the labelled cases, against Groq. Skipped unless LIVE=1; paced for the free tier.
 *
 *   LIVE=1 EVAL_OUT=eval.json npx vitest run src/modules/truth-lens/truthLens.eval.test.ts
 *   LIVE=1 RULES_ONLY=1 …   measures the rules alone
 *   LIVE=1 HOLDOUT=1 …      measures the held-out texts, never used for tuning
 */

const LIVE = process.env.LIVE === '1';
const PACE_MS = Number(process.env.PACE_MS ?? 12_000);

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
    const chat: ChatJSON | null = process.env.RULES_ONLY === '1' ? null : (o) => chatJSON({ ...o, env });
    clearCache();
    const rows = [];
    const cases = process.env.HOLDOUT === '1' ? HOLDOUT : CASES;
    for (const c of cases) {
      const r = await analyzeText(c.text, chat);
      rows.push({ id: c.id, expected: c.band, got: r.band, score: r.score, confidence: r.confidence, llm: r.llmUsed });
      if (chat) await new Promise((res) => setTimeout(res, PACE_MS));
    }
    const summary = scoreRun(rows);
    if (process.env.EVAL_OUT) writeFileSync(process.env.EVAL_OUT, JSON.stringify({ summary, rows }, null, 2));
    expect(rows).toHaveLength(cases.length);
  }, 900_000);
});
