// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  chatJSON,
  chatJSONWithMeta,
  createModelCooldowns,
  DEFAULT_MODELS,
  extractJSON,
  LLMUnavailable,
  modelChain,
  retryAfterSeconds,
  setLLMGate,
  type ChatJSONOptions,
  type LLMMeta,
} from './index';

const schema = z.object({ reply: z.string(), note: z.string().optional() });
const env = { GROQ_API_KEY: 'test-key', GROQ_MODELS: 'model-a,model-b' };

const answer = (content: string, status = 200, headers: Record<string, string> = {}, extra: Record<string, unknown> = {}) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 }, ...extra }), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
const error = (status: number, code = '', headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: { code, message: 'x' } }), { status, headers });

type Fetch = typeof fetch;
const asFetch = (f: unknown) => f as Fetch;
const bodyOf = (f: ReturnType<typeof vi.fn>, i = 0) => JSON.parse((f.mock.calls[i] as unknown as [string, RequestInit])[1].body as string);

function opts(fetchImpl: unknown, extra: Partial<ChatJSONOptions<z.infer<typeof schema>>> = {}): ChatJSONOptions<z.infer<typeof schema>> {
  return { system: 'sys', messages: [{ role: 'user', content: 'hi' }], schema, fetchImpl: asFetch(fetchImpl), env, gate: null, cooldowns: createModelCooldowns(), ...extra };
}

describe('extractJSON', () => {
  it('reads an object, even inside a code fence', () => {
    expect(extractJSON('```json\n{"reply":"ok"}\n```')).toEqual({ reply: 'ok' });
  });

  it('rejects text without a valid object', () => {
    expect(() => extractJSON('nope')).toThrow('no JSON object');
    expect(() => extractJSON('{nope}')).toThrow('invalid JSON');
  });
});

describe('modelChain and retryAfterSeconds', () => {
  it('defaults to the two production gpt-oss models', () => {
    expect(modelChain({})).toEqual([...DEFAULT_MODELS]);
    expect(DEFAULT_MODELS).toEqual(['openai/gpt-oss-120b', 'openai/gpt-oss-20b']);
  });

  it('puts GROQ_MODEL first and reads GROQ_MODELS without duplicates', () => {
    expect(modelChain({ GROQ_MODEL: 'x' })).toEqual(['x', ...DEFAULT_MODELS]);
    expect(modelChain({ GROQ_MODEL: 'b', GROQ_MODELS: ' a , b ,, c' })).toEqual(['b', 'a', 'c']);
  });

  it('reads seconds or an HTTP date, bounded', () => {
    expect(retryAfterSeconds('7', 0)).toBe(7);
    expect(retryAfterSeconds(null, 0)).toBe(20);
    expect(retryAfterSeconds('nonsense', 0)).toBe(20);
    expect(retryAfterSeconds('-3', 0)).toBe(20);
    expect(retryAfterSeconds('99999', 0)).toBe(300);
    expect(retryAfterSeconds(new Date(30_000).toUTCString(), 0)).toBe(30);
  });
});

describe('chatJSON', () => {
  it('calls Groq with strict structured outputs on a gpt-oss model', async () => {
    const fetchImpl = vi.fn(async () => answer('{"reply":"Halte.","note":null}'));
    const result = await chatJSON(opts(fetchImpl, { env: { GROQ_API_KEY: 'test-key' }, maxTokens: 300, temperature: 0.2 }));
    expect(result).toEqual({ reply: 'Halte.' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    const body = bodyOf(fetchImpl);
    expect(body).toMatchObject({
      model: 'openai/gpt-oss-120b',
      max_completion_tokens: 300,
      temperature: 0.2,
      reasoning_effort: 'low',
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hi' },
      ],
    });
    expect(body.response_format.type).toBe('json_schema');
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(body.response_format.json_schema.schema).toMatchObject({ required: ['reply', 'note'], additionalProperties: false });
  });

  it('uses JSON mode on models without strict support, and when asked', async () => {
    const fetchImpl = vi.fn(async () => answer('{"reply":"ok"}'));
    await chatJSON(opts(fetchImpl));
    expect(bodyOf(fetchImpl).response_format).toEqual({ type: 'json_object' });
    expect(bodyOf(fetchImpl).reasoning_effort).toBeUndefined();
    await chatJSON(opts(fetchImpl, { env: { GROQ_API_KEY: 'k' }, structured: false }));
    expect(bodyOf(fetchImpl, 1).response_format).toEqual({ type: 'json_object' });
  });

  it('is unavailable without a key, and says why', async () => {
    const onMeta = vi.fn();
    const err = await chatJSON(opts(vi.fn(), { env: {}, onMeta })).catch((e) => e);
    expect(err).toBeInstanceOf(LLMUnavailable);
    expect((err as LLMUnavailable).meta?.reason).toBe('no-key');
    expect(onMeta).toHaveBeenCalledOnce();
  });

  it('retries the same model, cooler, after a bad answer or a schema failure', async () => {
    for (const first of [() => answer('{"wrong":1}'), () => answer('not json'), () => error(400, 'json_validate_failed'), () => answer('')]) {
      const fetchImpl = vi.fn().mockImplementationOnce(first).mockResolvedValueOnce(answer('{"reply":"ok"}'));
      const { data, meta } = await chatJSONWithMeta(opts(fetchImpl, { temperature: 0.9 }));
      expect(data).toEqual({ reply: 'ok' });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
      expect(bodyOf(fetchImpl, 1).model).toBe('model-a');
      expect(bodyOf(fetchImpl, 1).temperature).toBeLessThanOrEqual(0.9);
      expect(meta.attempts).toHaveLength(2);
    }
  });

  it('lowers the temperature after a schema failure', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(answer('{"wrong":1}')).mockResolvedValueOnce(answer('{"reply":"ok"}'));
    await chatJSON(opts(fetchImpl, { temperature: 0.9 }));
    expect(bodyOf(fetchImpl, 1).temperature).toBeCloseTo(0.2);
  });

  it('moves to the next model on 429, 5xx, 498, 404 and timeouts', async () => {
    const timeout = () => Promise.reject(Object.assign(new Error('t'), { name: 'TimeoutError' }));
    for (const first of [() => error(429, '', { 'retry-after': '5' }), () => error(503), () => error(498), () => error(404), timeout]) {
      const fetchImpl = vi.fn().mockImplementationOnce(first).mockResolvedValueOnce(answer('{"reply":"ok"}'));
      const { meta } = await chatJSONWithMeta(opts(fetchImpl));
      expect(bodyOf(fetchImpl, 1).model).toBe('model-b');
      expect(meta).toMatchObject({ ok: true, model: 'model-b' });
    }
  });

  it('retries the same model after a network error', async () => {
    const fetchImpl = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(answer('{"reply":"ok"}'));
    await expect(chatJSON(opts(fetchImpl))).resolves.toEqual({ reply: 'ok' });
    expect(bodyOf(fetchImpl, 1).model).toBe('model-a');
  });

  it('skips a model that answered 429 until its retry-after is over', async () => {
    let t = 0;
    const cooldowns = createModelCooldowns();
    const now = () => t;
    const first = vi.fn().mockResolvedValueOnce(error(429, '', { 'retry-after': '10' })).mockResolvedValueOnce(answer('{"reply":"b"}'));
    await chatJSON(opts(first, { cooldowns, now }));
    const second = vi.fn(async () => answer('{"reply":"b"}'));
    await chatJSON(opts(second, { cooldowns, now }));
    expect(bodyOf(second).model).toBe('model-b');
    t = 11_000;
    const third = vi.fn(async () => answer('{"reply":"a"}'));
    await chatJSON(opts(third, { cooldowns, now }));
    expect(bodyOf(third).model).toBe('model-a');
  });

  it('fails fast with retryAfter when every model is rate limited', async () => {
    const cooldowns = createModelCooldowns();
    const fetchImpl = vi.fn(async () => error(429, '', { 'retry-after': '8' }));
    const err = (await chatJSON(opts(fetchImpl, { cooldowns, now: () => 0 })).catch((e) => e)) as LLMUnavailable;
    expect(err.meta).toMatchObject({ reason: 'rate-limited', retryAfterS: 8 });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const again = vi.fn();
    const err2 = (await chatJSON(opts(again, { cooldowns, now: () => 1000 })).catch((e) => e)) as LLMUnavailable;
    expect(again).not.toHaveBeenCalled();
    expect(err2.meta).toMatchObject({ reason: 'rate-limited', retryAfterS: 7 });
  });

  it('switches to JSON mode when strict mode is refused', async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(error(400, 'invalid_schema')).mockResolvedValueOnce(answer('{"reply":"ok"}'));
    await chatJSON(opts(fetchImpl, { env: { GROQ_API_KEY: 'k' } }));
    expect(bodyOf(fetchImpl).response_format.type).toBe('json_schema');
    expect(bodyOf(fetchImpl, 1).response_format.type).toBe('json_object');
  });

  it('stops at once on auth errors, oversize requests and other client errors', async () => {
    for (const [res, reason] of [
      [error(401), 'auth'],
      [error(413), 'too-large'],
      [error(400, 'bad'), 'bad-request'],
      [error(409), 'bad-request'],
    ] as const) {
      const fetchImpl = vi.fn(async () => res.clone());
      const err = (await chatJSON(opts(fetchImpl)).catch((e) => e)) as LLMUnavailable;
      expect(err).toBeInstanceOf(LLMUnavailable);
      expect(err.meta?.reason).toBe(reason);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it('turns a body that fails mid-read into a retry, never a raw error', async () => {
    const broken = { status: 200, ok: true, headers: new Headers(), text: () => Promise.reject(Object.assign(new Error('t'), { name: 'TimeoutError' })) };
    const fetchImpl = vi.fn().mockResolvedValueOnce(broken).mockResolvedValueOnce(answer('{"reply":"ok"}'));
    await expect(chatJSON(opts(fetchImpl))).resolves.toEqual({ reply: 'ok' });
    expect(bodyOf(fetchImpl, 1).model).toBe('model-b');
  });

  it('gives up after three attempts', async () => {
    const fetchImpl = vi.fn(async () => answer('not json'));
    const err = (await chatJSON(opts(fetchImpl)).catch((e) => e)) as LLMUnavailable;
    expect(err).toBeInstanceOf(LLMUnavailable);
    expect(err.meta?.reason).toBe('json');
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('respects the overall deadline and cuts each attempt to what is left', async () => {
    let t = 0;
    const fetchImpl = vi.fn(async () => {
      t += 9000;
      return answer('not json');
    });
    const err = (await chatJSON(opts(fetchImpl, { now: () => t, deadlineMs: 10_000 })).catch((e) => e)) as LLMUnavailable;
    expect(err.meta?.reason).toBe('json');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const none = vi.fn();
    const late = (await chatJSON(opts(none, { now: () => 5000, deadlineAt: 5500 })).catch((e) => e)) as LLMUnavailable;
    expect(none).not.toHaveBeenCalled();
    expect(late.meta?.reason).toBe('deadline');
  });

  it('wraps anything unexpected into LLMUnavailable', async () => {
    const fetchImpl = vi.fn(async () => answer('{"reply":"ok"}'));
    const throwing = z.object({ reply: z.string() }).transform(() => {
      throw new Error('bug');
    });
    const err = await chatJSON({ ...opts(fetchImpl), schema: throwing as never }).catch((e) => e);
    expect(err).toBeInstanceOf(LLMUnavailable);
  });

  it('returns metadata: model, mode, attempts, tokens, latency', async () => {
    let t = 0;
    const fetchImpl = vi.fn(async () => {
      t += 300;
      return answer('{"reply":"ok"}');
    });
    const onMeta = vi.fn();
    const { meta } = await chatJSONWithMeta(opts(fetchImpl, { now: () => t, task: 'guard', onMeta, env: { GROQ_API_KEY: 'k' } }));
    expect(meta).toMatchObject({ ok: true, task: 'guard', model: 'openai/gpt-oss-120b', mode: 'json_schema', latencyMs: 300, tokens: { total: 15 } });
    expect(meta.attempts).toEqual([{ model: 'openai/gpt-oss-120b', mode: 'json_schema', ms: 300, status: 200 }]);
    expect(onMeta).toHaveBeenCalledWith(meta);
  });

  it('asks the gate before calling and reports to it after', async () => {
    const records: LLMMeta[] = [];
    const closed = { admit: () => false, record: (m: LLMMeta) => void records.push(m) };
    const fetchImpl = vi.fn(async () => answer('{"reply":"ok"}'));
    const err = (await chatJSON(opts(fetchImpl, { gate: closed })).catch((e) => e)) as LLMUnavailable;
    expect(err.meta?.reason).toBe('gated');
    expect(fetchImpl).not.toHaveBeenCalled();

    const open = { admit: async () => true, record: (m: LLMMeta) => void records.push(m) };
    await chatJSON(opts(fetchImpl, { gate: open }));
    await new Promise((r) => setTimeout(r, 0));
    expect(records).toHaveLength(1);
    expect(records[0].ok).toBe(true);

    const broken = { admit: () => Promise.reject(new Error('db down')), record: () => Promise.reject(new Error('db down')) };
    await expect(chatJSON(opts(fetchImpl, { gate: broken }))).resolves.toEqual({ reply: 'ok' });
  });

  it('uses the process gate when none is given', async () => {
    const admit = vi.fn(() => false);
    setLLMGate({ admit, record: () => undefined });
    try {
      const rest = opts(vi.fn());
      delete rest.gate;
      await expect(chatJSON(rest)).rejects.toBeInstanceOf(LLMUnavailable);
      expect(admit).toHaveBeenCalled();
    } finally {
      setLLMGate(null);
    }
  });
});
