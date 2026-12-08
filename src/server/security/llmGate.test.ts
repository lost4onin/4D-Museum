// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LLMMeta } from '@/lib/llm';
import { createLLMGate, installLLMGate } from './llmGate';
import { createCooldown, createDailyBudget } from './limits';
import { createMemoryStore, setCounterStore } from './store';

beforeEach(() => setCounterStore(createMemoryStore()));
afterEach(() => setCounterStore(null));

const meta = (over: Partial<LLMMeta> = {}): LLMMeta => ({
  ok: true,
  model: 'm',
  mode: 'json_schema',
  latencyMs: 10,
  attempts: [{ model: 'm', mode: 'json_schema', ms: 10, status: 200 }],
  tokens: { prompt: 1, completion: 1, total: 40 },
  ...over,
});

describe('createLLMGate', () => {
  it('spends the budget and closes when it is gone', async () => {
    const budget = createDailyBudget(() => ({ requests: 2, tokens: 1000 }));
    const gate = createLLMGate({ budget, log: () => undefined });
    expect(await gate.admit()).toBe(true);
    await gate.record(meta());
    expect(await budget.usage()).toMatchObject({ requests: 1, tokens: 40 });
    await gate.record(meta({ tokens: undefined }));
    expect(await gate.admit()).toBe(false);
  });

  it('pauses the LLM site-wide when every model said 429, and logs failures', async () => {
    const cooldown = createCooldown('gate-test');
    const log = vi.fn();
    const gate = createLLMGate({ cooldown, log });
    await gate.record(meta({ ok: false, reason: 'rate-limited', retryAfterS: 30 }));
    expect(log).toHaveBeenCalledOnce();
    expect(await gate.admit()).toBe(false);
    expect(await cooldown.until()).toBeGreaterThan(Date.now());
  });

  it('logs a structured line without any text by default', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await createLLMGate().record(meta({ ok: false, reason: 'timeout', task: 'guard', attempts: [{ model: 'm', mode: 'json_object', ms: 5, failure: 'timeout' }] }));
    expect(JSON.parse(warn.mock.calls[0][0] as string)).toMatchObject({ evt: 'llm_fail', task: 'guard', reason: 'timeout', attempts: ['m:-:timeout'] });
    warn.mockRestore();
  });

  it('installs once', () => {
    expect(() => {
      installLLMGate();
      installLLMGate();
    }).not.toThrow();
  });
});
