import { withStore } from './store';

/**
 * Rate limits, the daily LLM budget and the pause after a 429, all on the pluggable counter store.
 */

export interface LimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until the request would be allowed (0 when ok). */
  retryAfterS: number;
}

export interface Limiter {
  check(key: string, now?: number): Promise<LimitResult>;
}

/**
 * A sliding-window counter: the current fixed window plus the previous one weighted by how much of it still
 * overlaps the last `windowMs`. Smooth at window edges (no double burst), two counters per key.
 */
export function createLimiter({ name, limit, windowMs }: { name: string; limit: number; windowMs: number }): Limiter {
  return {
    async check(key, now = Date.now()) {
      const index = Math.floor(now / windowMs);
      const into = (now - index * windowMs) / windowMs;
      const cur = `rl:${name}:${key}:${index}`;
      const prev = `rl:${name}:${key}:${index - 1}`;
      const [count, before] = await withStore(async (s) => [await s.incr(cur, 1, windowMs * 2, now), await s.get(prev, now)]);
      const estimate = before * (1 - into) + count;
      if (estimate <= limit) return { ok: true, remaining: Math.floor(limit - estimate), retryAfterS: 0 };
      // Time until the weighted previous window has decayed enough, at most to the end of this window.
      const over = estimate - limit;
      const wait = before > 0 ? Math.min(1 - into, over / before) : 1 - into;
      return { ok: false, remaining: 0, retryAfterS: Math.max(1, Math.ceil((wait * windowMs) / 1000)) };
    },
  };
}

const DAY_MS = 86_400_000;
const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);

export interface BudgetLimits {
  /** LLM calls (attempts) per UTC day across the site. */
  requests: number;
  /** LLM tokens per UTC day across the site. */
  tokens: number;
}

/** Limits from the env (`LLM_DAILY_REQUESTS`, `LLM_DAILY_TOKENS`), with defaults under Groq's per-model daily caps. */
export function budgetLimits(env: Record<string, string | undefined> = process.env): BudgetLimits {
  const num = (v: string | undefined, d: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : d;
  };
  // Groq's base limits: 1K requests and 200K tokens a day per model; two models in the chain.
  return { requests: num(env.LLM_DAILY_REQUESTS, 1800), tokens: num(env.LLM_DAILY_TOKENS, 360_000) };
}

export interface DailyBudget {
  /** True while today's spend is under both limits. */
  available(now?: number): Promise<boolean>;
  spend(requests: number, tokens: number, now?: number): Promise<void>;
  usage(now?: number): Promise<{ requests: number; tokens: number; day: string }>;
}

export function createDailyBudget(limits: () => BudgetLimits = () => budgetLimits()): DailyBudget {
  const keys = (now: number) => ({ r: `budget:req:${dayKey(now)}`, t: `budget:tok:${dayKey(now)}` });
  return {
    async available(now = Date.now()) {
      const { r, t } = keys(now);
      const [req, tok] = await withStore(async (s) => [await s.get(r, now), await s.get(t, now)]);
      const l = limits();
      return req < l.requests && tok < l.tokens;
    },
    async spend(requests, tokens, now = Date.now()) {
      const { r, t } = keys(now);
      await withStore(async (s) => {
        if (requests > 0) await s.incr(r, requests, DAY_MS * 2, now);
        if (tokens > 0) await s.incr(t, tokens, DAY_MS * 2, now);
      });
    },
    async usage(now = Date.now()) {
      const { r, t } = keys(now);
      const [requests, tokens] = await withStore(async (s) => [await s.get(r, now), await s.get(t, now)]);
      return { requests, tokens, day: dayKey(now) };
    },
  };
}

/** A site-wide pause after Groq said 429 on every model: fallbacks become instant instead of waiting on errors. */
export interface Cooldown {
  pause(seconds: number, now?: number): Promise<void>;
  /** Epoch ms until which the LLM is paused (0 when not paused). */
  until(now?: number): Promise<number>;
}

export function createCooldown(name = 'llm'): Cooldown {
  const key = `pause:${name}`;
  return {
    async pause(seconds, now = Date.now()) {
      const until = now + Math.max(1, seconds) * 1000;
      await withStore((s) => s.max(key, until, until - now, now));
    },
    async until(now = Date.now()) {
      const u = await withStore((s) => s.get(key, now));
      return u > now ? u : 0;
    },
  };
}
