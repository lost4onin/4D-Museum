import type { z } from 'zod';
import { dropForcedNulls, toStrictJSONSchema } from './strictSchema';

/**
 * The one door to the LLM (Groq, OpenAI-compatible API), server-side only.
 *
 * Contract: a call either returns data that passed the zod schema, or throws `LLMUnavailable`. Nothing else escapes
 * (timeouts, network errors, odd bodies, 4xx/5xx, schema failures, even bugs), so every caller can fall back to a
 * mode that does not need the LLM, and a route never answers 500 because of the model.
 *
 * - Structured outputs: strict `json_schema` (constrained decoding) on the models Groq lists as supporting it,
 *   JSON mode otherwise or when the schema can't be expressed.
 * - A model chain (`GROQ_MODELS`, comma-separated; `GROQ_MODEL` is put first): a 429, 5xx, 498 or timeout moves on to
 *   the next model, a bad answer retries the same model cooler. A model that answered 429 is skipped until its
 *   `retry-after` is over.
 * - One overall deadline per call (`deadlineAt` or `deadlineMs`), kept under the route's `maxDuration`.
 * - Metadata (model, latency, attempts, tokens, failure reason) for telemetry, through `onMeta` or `chatJSONWithMeta`.
 */

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';

/** Production models on Groq (checked 2026-12-08), both with strict structured outputs and separate rate limits. */
export const DEFAULT_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'] as const;

/** Models Groq documents with `strict: true` JSON-schema support (2026-12-08). Others get JSON mode. */
const STRICT_MODELS = new Set(['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'meta-models/muse-spark-open']);

export const DEFAULT_DEADLINE_MS = 20_000;
const DEFAULT_ATTEMPT_MS = 12_000;
/** Below this, another attempt can't finish in time: stop and let the caller fall back. */
const MIN_ATTEMPT_MS = 1_500;
const MAX_ATTEMPTS = 3;
const DEFAULT_COOLDOWN_S = 20;
const MAX_COOLDOWN_S = 300;

export type LLMFailure =
  | 'no-key'
  | 'gated'
  | 'deadline'
  | 'timeout'
  | 'network'
  | 'rate-limited'
  | 'server'
  | 'auth'
  | 'too-large'
  | 'bad-request'
  | 'bad-body'
  | 'json'
  | 'schema'
  | 'internal';

export interface LLMAttempt {
  model: string;
  mode: 'json_schema' | 'json_object';
  status?: number;
  ms: number;
  failure?: LLMFailure;
}

export interface LLMMeta {
  /** A short label for logs and telemetry (e.g. "guard", "detector"). */
  task?: string;
  ok: boolean;
  /** The model that answered, or null. */
  model: string | null;
  mode: 'json_schema' | 'json_object' | null;
  latencyMs: number;
  attempts: LLMAttempt[];
  tokens?: { prompt: number; completion: number; total: number };
  /** Why the call failed (the last failure), when it did. */
  reason?: LLMFailure;
  /** Seconds until a retry can work, when every model said 429. */
  retryAfterS?: number;
}

export class LLMUnavailable extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
    readonly meta?: LLMMeta,
  ) {
    super(message);
    this.name = 'LLMUnavailable';
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** A process-wide check before each call (daily budget, global pause) and a report after it. Set by the server. */
export interface LLMGate {
  admit(task?: string): boolean | Promise<boolean>;
  record(meta: LLMMeta): void | Promise<void>;
}

export interface ChatJSONOptions<T> {
  system: string;
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  maxTokens?: number;
  /** Sampling temperature for this call (default 0.8). Retries after a bad answer run cooler. */
  temperature?: number;
  /** Cap for one attempt (default 12 s); always cut to what is left of the deadline. */
  timeoutMs?: number;
  /** Overall budget for the call, every attempt included (default 20 s). Ignored when `deadlineAt` is set. */
  deadlineMs?: number;
  /** Absolute deadline (epoch ms) shared by every call of one request. */
  deadlineAt?: number;
  task?: string;
  /** The model chain to use instead of the env's. */
  models?: string[];
  /** Ask for strict JSON-schema output when the model supports it (default true). */
  structured?: boolean;
  onMeta?: (meta: LLMMeta) => void;
  /** Overrides the process gate (null: none). */
  gate?: LLMGate | null;
  /** Injected in tests; the global fetch otherwise. */
  fetchImpl?: typeof fetch;
  /** Injected in tests; process.env otherwise. */
  env?: Record<string, string | undefined>;
  /** Injected in tests; Date.now otherwise. */
  now?: () => number;
  /** Injected in tests; the shared per-process cool-downs otherwise. */
  cooldowns?: ModelCooldowns;
}

export type ChatJSON = <T>(options: ChatJSONOptions<T>) => Promise<T>;

/** Models that answered 429, skipped until their `retry-after` is over (per server instance). */
export interface ModelCooldowns {
  until(model: string): number;
  pause(model: string, untilMs: number): void;
}

export function createModelCooldowns(): ModelCooldowns {
  const map = new Map<string, number>();
  return {
    until: (model) => map.get(model) ?? 0,
    pause: (model, untilMs) => {
      map.set(model, Math.max(map.get(model) ?? 0, untilMs));
    },
  };
}

const sharedCooldowns = createModelCooldowns();
let processGate: LLMGate | null = null;

/** Installs the process-wide gate (budget and pause). The server's security layer calls this once. */
export function setLLMGate(gate: LLMGate | null): void {
  processGate = gate;
}

/** The model chain: `GROQ_MODELS` (comma-separated), with `GROQ_MODEL` first, else the defaults. Deduplicated. */
export function modelChain(env: Record<string, string | undefined>): string[] {
  const listed = (env.GROQ_MODELS ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const chain = [env.GROQ_MODEL?.trim(), ...(listed.length ? listed : DEFAULT_MODELS)].filter((m): m is string => !!m);
  return [...new Set(chain)];
}

/** Reads `retry-after` (seconds or an HTTP date) into seconds, bounded. */
export function retryAfterSeconds(header: string | null, nowMs: number): number {
  if (!header) return DEFAULT_COOLDOWN_S;
  const n = Number(header);
  let s = Number.isFinite(n) ? n : (Date.parse(header) - nowMs) / 1000;
  if (!Number.isFinite(s) || s <= 0) s = DEFAULT_COOLDOWN_S;
  return Math.min(MAX_COOLDOWN_S, Math.ceil(s));
}

/** A failure worth one more try. `next` moves on to the next model; otherwise the same model is retried. */
class AttemptError extends Error {
  constructor(
    readonly failure: LLMFailure,
    message: string,
    readonly next: boolean,
    readonly fatal = false,
    readonly status?: number,
  ) {
    super(message);
  }
}

/** Pulls the first JSON object out of a model answer, tolerating a stray code fence. */
export function extractJSON(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AttemptError('json', 'no JSON object in the answer', false);
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    throw new AttemptError('json', `invalid JSON: ${(err as Error).message}`, false);
  }
}

interface GroqBody {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  error?: { code?: string; type?: string; message?: string };
}

async function readBody(res: Response): Promise<GroqBody> {
  let text: string;
  try {
    text = await res.text();
  } catch (err) {
    throw new AttemptError('bad-body', `body read: ${(err as Error).name}`, true);
  }
  try {
    return JSON.parse(text) as GroqBody;
  } catch {
    return {};
  }
}

interface AttemptPlan {
  model: string;
  mode: 'json_schema' | 'json_object';
  temperature: number;
  timeoutMs: number;
}

async function attempt<T>(
  o: ChatJSONOptions<T>,
  key: string,
  plan: AttemptPlan,
  strict: ReturnType<typeof toStrictJSONSchema>,
  onUsage: (u: GroqBody['usage']) => void,
  onRetryAfter: (header: string | null) => void,
): Promise<T> {
  const doFetch = o.fetchImpl ?? fetch;
  const response_format =
    plan.mode === 'json_schema' && strict
      ? { type: 'json_schema', json_schema: { name: 'answer', strict: true, schema: strict.strict } }
      : { type: 'json_object' };
  const body: Record<string, unknown> = {
    model: plan.model,
    temperature: plan.temperature,
    max_completion_tokens: o.maxTokens ?? 600,
    response_format,
    messages: [{ role: 'system', content: o.system }, ...o.messages],
  };
  if (plan.model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low';

  let res: Response;
  try {
    res = await doFetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(plan.timeoutMs),
    });
  } catch (err) {
    const name = (err as Error)?.name;
    if (name === 'TimeoutError' || name === 'AbortError') throw new AttemptError('timeout', 'timed out', true);
    throw new AttemptError('network', `network: ${(err as Error)?.message ?? String(err)}`, false);
  }

  const status = res.status;
  if (status === 429) {
    onRetryAfter(res.headers.get('retry-after'));
    throw new AttemptError('rate-limited', 'HTTP 429', true, false, status);
  }
  if (status === 401 || status === 403) throw new AttemptError('auth', `HTTP ${status}`, false, true, status);
  if (status === 413) throw new AttemptError('too-large', 'HTTP 413', false, true, status);
  if (status === 404) throw new AttemptError('bad-request', 'HTTP 404 (model)', true, false, status);
  if (status >= 500 || status === 498) throw new AttemptError('server', `HTTP ${status}`, true, false, status);

  const parsedBody = await readBody(res);
  if (status === 400 || status === 422) {
    const code = parsedBody.error?.code ?? '';
    // json_validate_failed: the model produced invalid JSON. The most common transient failure: retry, cooler.
    if (code === 'json_validate_failed') throw new AttemptError('json', 'json_validate_failed', false, false, status);
    // Another 400 under strict mode is most likely the schema: the next attempt uses JSON mode.
    throw new AttemptError('bad-request', `HTTP ${status} ${code}`.trim(), false, plan.mode !== 'json_schema', status);
  }
  if (!res.ok) throw new AttemptError('bad-request', `HTTP ${status}`, false, true, status);

  onUsage(parsedBody.usage);
  const content = parsedBody.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new AttemptError('bad-body', 'empty answer', false);
  let value = extractJSON(content);
  if (plan.mode === 'json_schema' && strict) value = dropForcedNulls(value, strict.original);
  const parsed = o.schema.safeParse(value);
  if (!parsed.success) throw new AttemptError('schema', `schema: ${parsed.error.message.slice(0, 200)}`, false);
  return parsed.data;
}

/** Calls the model chain and returns the validated data with the call's metadata. Throws `LLMUnavailable` only. */
export async function chatJSONWithMeta<T>(o: ChatJSONOptions<T>): Promise<{ data: T; meta: LLMMeta }> {
  const now = o.now ?? Date.now;
  const started = now();
  const meta: LLMMeta = { task: o.task, ok: false, model: null, mode: null, latencyMs: 0, attempts: [] };
  const gate = o.gate === undefined ? processGate : o.gate;

  const finish = (reason: LLMFailure, message: string, cause?: unknown): never => {
    meta.reason = reason;
    meta.latencyMs = now() - started;
    report();
    throw new LLMUnavailable(message, cause, meta);
  };
  const report = () => {
    try {
      o.onMeta?.(meta);
    } catch {
      /* telemetry must never break a call */
    }
    if (gate && meta.reason !== 'gated' && meta.reason !== 'no-key') {
      Promise.resolve()
        .then(() => gate.record(meta))
        .catch(() => undefined);
    }
  };

  try {
    const env = o.env ?? process.env;
    const key = env.GROQ_API_KEY;
    if (!key) return finish('no-key', 'GROQ_API_KEY is not set');
    if (gate) {
      let admitted = false;
      try {
        admitted = await gate.admit(o.task);
      } catch {
        admitted = true; // a broken budget store must not take the AI down with it
      }
      if (!admitted) return finish('gated', 'LLM paused or daily budget spent');
    }

    const cooldowns = o.cooldowns ?? sharedCooldowns;
    const deadline = o.deadlineAt ?? started + (o.deadlineMs ?? DEFAULT_DEADLINE_MS);
    const chain = (o.models?.length ? o.models : modelChain(env)).filter((m) => cooldowns.until(m) <= now());
    if (!chain.length) {
      meta.retryAfterS = Math.max(1, Math.ceil((Math.min(...modelChain(env).map((m) => cooldowns.until(m))) - now()) / 1000));
      return finish('rate-limited', 'every model is cooling down after a 429');
    }

    const strict = o.structured === false ? null : toStrictJSONSchema(o.schema);
    let modelIndex = 0;
    let temperature = o.temperature ?? 0.8;
    let forceJsonMode = false;
    let last: AttemptError | undefined;
    const retryAfters: number[] = [];

    for (let i = 0; i < MAX_ATTEMPTS && modelIndex < chain.length; i++) {
      const left = deadline - now();
      if (left < MIN_ATTEMPT_MS) return finish(last?.failure ?? 'deadline', 'deadline reached', last);
      const model = chain[modelIndex];
      const mode = strict && !forceJsonMode && STRICT_MODELS.has(model) ? 'json_schema' : 'json_object';
      const plan: AttemptPlan = { model, mode, temperature, timeoutMs: Math.min(o.timeoutMs ?? DEFAULT_ATTEMPT_MS, left) };
      const t0 = now();
      try {
        const data = await attempt(
          o,
          key,
          plan,
          strict,
          (u) => {
            if (!u) return;
            const prev = meta.tokens ?? { prompt: 0, completion: 0, total: 0 };
            meta.tokens = {
              prompt: prev.prompt + (u.prompt_tokens ?? 0),
              completion: prev.completion + (u.completion_tokens ?? 0),
              total: prev.total + (u.total_tokens ?? 0),
            };
          },
          (header) => {
            const s = retryAfterSeconds(header, now());
            retryAfters.push(s);
            cooldowns.pause(model, now() + s * 1000);
          },
        );
        meta.attempts.push({ model, mode, ms: now() - t0, status: 200 });
        meta.ok = true;
        meta.model = model;
        meta.mode = mode;
        meta.latencyMs = now() - started;
        report();
        return { data, meta };
      } catch (err) {
        const e = err instanceof AttemptError ? err : new AttemptError('internal', String((err as Error)?.message ?? err), false, true);
        meta.attempts.push({ model, mode, ms: now() - t0, status: e.status, failure: e.failure });
        last = e;
        if (e.fatal) return finish(e.failure, `LLM ${e.failure}: ${e.message}`, e);
        if (e.failure === 'bad-request' && mode === 'json_schema') forceJsonMode = true;
        if (e.failure === 'json' || e.failure === 'schema') temperature = Math.min(temperature, 0.2);
        if (e.next) modelIndex += 1;
      }
    }
    if (last?.failure === 'rate-limited' && retryAfters.length) meta.retryAfterS = Math.min(...retryAfters);
    return finish(last?.failure ?? 'internal', `LLM failed after ${meta.attempts.length} attempts`, last);
  } catch (err) {
    if (err instanceof LLMUnavailable) throw err;
    meta.reason = 'internal';
    meta.latencyMs = now() - started;
    report();
    throw new LLMUnavailable('LLM call failed unexpectedly', err, meta);
  }
}

/** Calls the model, validates the answer with zod, falls back along the model chain. Throws `LLMUnavailable` only. */
export const chatJSON: ChatJSON = async (o) => (await chatJSONWithMeta(o)).data;
