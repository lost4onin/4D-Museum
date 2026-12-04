import type { z } from 'zod';

/**
 * The one door to the LLM (Groq, OpenAI-compatible API), server-side only.
 * Every caller handles `LLMUnavailable` with a mode that does not need the LLM.
 */

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';

export class LLMUnavailable extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'LLMUnavailable';
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatJSONOptions<T> {
  system: string;
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  /** Injected in tests; the global fetch otherwise. */
  fetchImpl?: typeof fetch;
  /** Injected in tests; process.env otherwise. */
  env?: Record<string, string | undefined>;
}

export type ChatJSON = <T>(options: ChatJSONOptions<T>) => Promise<T>;

/** A failure worth one more try: network error, timeout, 5xx, or an answer that isn't the JSON asked for. */
class Retryable extends Error {}

/** Pulls the first JSON object out of a model answer, tolerating a stray code fence. */
export function extractJSON(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Retryable('no JSON object in the answer');
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (err) {
    throw new Retryable(`invalid JSON: ${(err as Error).message}`);
  }
}

async function callOnce<T>(o: ChatJSONOptions<T>, key: string, model: string): Promise<T> {
  const doFetch = o.fetchImpl ?? fetch;
  let res: Response;
  try {
    res = await doFetch(GROQ_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        temperature: o.temperature ?? 0.8,
        max_completion_tokens: o.maxTokens ?? 600,
        reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: o.system }, ...o.messages],
      }),
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(o.timeoutMs ?? 12_000) : undefined,
    });
  } catch (err) {
    throw new Retryable(`network: ${(err as Error).message}`);
  }
  if (res.status === 429) throw new LLMUnavailable('rate limited');
  if (res.status >= 500) throw new Retryable(`HTTP ${res.status}`);
  if (!res.ok) throw new LLMUnavailable(`HTTP ${res.status}`);

  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content ?? '';
  const parsed = o.schema.safeParse(extractJSON(content));
  if (!parsed.success) throw new Retryable(`schema: ${parsed.error.message}`);
  return parsed.data;
}

/** Calls the model in JSON mode, validates the answer with zod, and retries once. Throws `LLMUnavailable`. */
export const chatJSON: ChatJSON = async (o) => {
  const env = o.env ?? process.env;
  const key = env.GROQ_API_KEY;
  if (!key) throw new LLMUnavailable('GROQ_API_KEY is not set');
  const model = env.GROQ_MODEL || DEFAULT_MODEL;

  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await callOnce(o, key, model);
    } catch (err) {
      if (!(err instanceof Retryable)) throw err;
      last = err;
    }
  }
  throw new LLMUnavailable('LLM failed twice', last);
};
