import { setLLMGate, type LLMGate, type LLMMeta } from '@/lib/llm';
import { createCooldown, createDailyBudget, type Cooldown, type DailyBudget } from './limits';

/**
 * The process-wide LLM gate: before a call, the site-wide 429 pause and the daily budget; after it, the spend and,
 * when every model said 429, the pause. Installed once by the API routes; the LLM core then applies it to every
 * caller (guard, detector, MCP) without them knowing.
 */
export function createLLMGate({ budget = createDailyBudget(), cooldown = createCooldown(), log = defaultLog }: { budget?: DailyBudget; cooldown?: Cooldown; log?: (meta: LLMMeta) => void } = {}): LLMGate {
  return {
    async admit() {
      if ((await cooldown.until()) > 0) return false;
      return budget.available();
    },
    async record(meta) {
      if (!meta.ok) log(meta);
      const attempts = meta.attempts.length;
      await budget.spend(attempts, meta.tokens?.total ?? 0);
      if (meta.reason === 'rate-limited' && meta.retryAfterS) await cooldown.pause(meta.retryAfterS);
    },
  };
}

/** One structured line per failed call, picked up by the host's logs (no prompt, no visitor text). */
function defaultLog(meta: LLMMeta): void {
  console.warn(
    JSON.stringify({
      evt: 'llm_fail',
      task: meta.task,
      reason: meta.reason,
      ms: meta.latencyMs,
      attempts: meta.attempts.map((a) => `${a.model}:${a.status ?? '-'}:${a.failure ?? 'ok'}`),
      retryAfterS: meta.retryAfterS,
    }),
  );
}

let installed = false;

/** Installs the gate once per process. Safe to call from every route module. */
export function installLLMGate(): void {
  if (installed) return;
  installed = true;
  setLLMGate(createLLMGate());
}
