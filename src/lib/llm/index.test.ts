import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { chatJSON, extractJSON, LLMUnavailable } from './index';

const schema = z.object({ reply: z.string() });
const env = { GROQ_API_KEY: 'test-key', GROQ_MODEL: 'test-model' };

const answer = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status, headers: { 'Content-Type': 'application/json' } });

function call(fetchImpl: typeof fetch, extra: Record<string, unknown> = {}) {
  return chatJSON({ system: 'sys', messages: [{ role: 'user', content: 'hi' }], schema, fetchImpl, env, ...extra });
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

describe('chatJSON', () => {
  it('calls Groq in JSON mode with the configured model and key', async () => {
    const fetchImpl = vi.fn(async () => answer('{"reply":"Halte."}'));
    await expect(call(fetchImpl as unknown as typeof fetch, { maxTokens: 300, temperature: 0.2 })).resolves.toEqual({ reply: 'Halte.' });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({
      model: 'test-model',
      max_completion_tokens: 300,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hi' },
      ],
    });
  });

  it('defaults to gpt-oss-120b', async () => {
    const fetchImpl = vi.fn(async () => answer('{"reply":"ok"}'));
    await chatJSON({ system: 's', messages: [], schema, fetchImpl: fetchImpl as unknown as typeof fetch, env: { GROQ_API_KEY: 'k' } });
    const init = (fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(JSON.parse(init.body as string).model).toBe('openai/gpt-oss-120b');
  });

  it('is unavailable without a key', async () => {
    await expect(chatJSON({ system: 's', messages: [], schema, env: {} })).rejects.toBeInstanceOf(LLMUnavailable);
  });

  it('retries once after a bad answer, a server error or a network error', async () => {
    for (const first of [() => answer('{"wrong":1}'), () => answer('', 503), () => Promise.reject(new TypeError('offline'))]) {
      const fetchImpl = vi.fn().mockImplementationOnce(first).mockResolvedValueOnce(answer('{"reply":"ok"}'));
      await expect(call(fetchImpl as unknown as typeof fetch)).resolves.toEqual({ reply: 'ok' });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    }
  });

  it('gives up after two failures', async () => {
    const fetchImpl = vi.fn(async () => answer('not json'));
    await expect(call(fetchImpl as unknown as typeof fetch)).rejects.toThrow('LLM failed twice');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it('does not retry on rate limits or client errors', async () => {
    for (const status of [429, 401]) {
      const fetchImpl = vi.fn(async () => answer('', status));
      await expect(call(fetchImpl as unknown as typeof fetch)).rejects.toBeInstanceOf(LLMUnavailable);
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });
});
