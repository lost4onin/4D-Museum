// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryRepository, type Repository, setRepositoryForTests } from '@/server/db';

const afterMock = vi.hoisted(() => ({ calls: [] as (() => unknown)[], throws: false }));
vi.mock('next/server', () => ({
  after: (task: () => unknown) => {
    if (afterMock.throws) throw new Error('outside a request');
    afterMock.calls.push(task);
  },
}));

import {
  buildDetectorRun,
  buildGuardTurn,
  buildMcpCall,
  maybePurge,
  recordDetectorRun,
  recordEventBatch,
  recordGuardTurn,
  recordMcpCall,
  resetPurgeClock,
  schedule,
  summarizeArgs,
} from './index';
import type { RequestPrivacy } from './privacy';

const V = '11111111-1111-4111-8111-111111111111';
const privacy: RequestPrivacy = { visitorId: V, optedOut: false, gpc: false, ipHmac: 'ip' };
const objecting: RequestPrivacy = { ...privacy, optedOut: true };

let repo: Repository;

/** Runs what `after()` queued, as Next would once the response is sent. */
async function flushAfter() {
  const tasks = afterMock.calls.splice(0);
  await Promise.all(tasks.map((task) => task()));
}

beforeEach(() => {
  repo = createMemoryRepository();
  setRepositoryForTests(repo);
  afterMock.calls = [];
  afterMock.throws = false;
  resetPurgeClock();
});

afterEach(() => setRepositoryForTests());

describe('schedule', () => {
  it('defers to after(), or runs at once outside a request, and never throws', async () => {
    const task = vi.fn(async () => {});
    schedule(task);
    expect(task).not.toHaveBeenCalled();
    await flushAfter();
    expect(task).toHaveBeenCalledOnce();

    afterMock.throws = true;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    schedule(async () => {
      throw new Error('boom');
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('purges at most every six hours', () => {
    const purge = vi.spyOn(repo, 'purge');
    expect(maybePurge(repo, 10 * 3_600_000)).toBe(true);
    expect(maybePurge(repo, 11 * 3_600_000)).toBe(false);
    expect(maybePurge(repo, 17 * 3_600_000)).toBe(true);
    return flushAfter().then(() => expect(purge).toHaveBeenCalledTimes(2));
  });
});

describe('guard turns', () => {
  it('keeps scrubbed text unless the visitor objected, and clamps numbers', () => {
    const input = { gameId: 'g', n: 2, answer: 'écrivez-moi à a@b.fr', scores: { signal: 12.4, total: 5000 }, confidence: 140, latencyMs: -3 };
    const row = buildGuardTurn(privacy, input, 7);
    expect(row).toMatchObject({
      visitorId: V,
      answer: 'écrivez-moi à [e-mail]',
      scores: { signal: 12, llm: null, total: 1000 },
      confidence: 100,
      latencyMs: 0,
      verdict: null,
      optedOut: false,
      ipHmac: 'ip',
      at: 7,
    });
    expect(row.answerSha256).toHaveLength(64);
    expect(buildGuardTurn(objecting, input).answer).toBeNull();
    expect(buildGuardTurn(privacy, { n: Number.NaN, answer: '' })).toMatchObject({ n: 0, gameId: null, signals: null });
  });

  it('writes after the response', async () => {
    recordGuardTurn(privacy, { n: 1, answer: 'bonjour', verdict: 'human', confidence: 70 });
    expect((await repo.summary()).counts.guardTurns).toBe(0);
    await flushAfter();
    expect((await repo.summary()).verdicts).toEqual([{ key: 'human', count: 1 }]);
  });
});

describe('opt-out unlinking', () => {
  it('keeps no visitor id and no answer hash for a guard turn', () => {
    const row = buildGuardTurn(objecting, { n: 1, answer: 'oui' });
    expect(row).toMatchObject({ visitorId: null, answer: null, answerSha256: null, optedOut: true });
  });

  it('keeps no visitor id and only a day-keyed hash for a detector run', () => {
    const input = { source: 'web' as const, text: 'oui', score: 50, band: 'douteux', llmUsed: false };
    const row = buildDetectorRun(objecting, input, Date.UTC(2026, 11, 3));
    expect(row.visitorId).toBeNull();
    expect(row.text).toBeNull();
    expect(row.textSha256).toHaveLength(64);
    expect(row.textSha256).not.toBe(buildDetectorRun(privacy, input, 1).textSha256);
    expect(buildDetectorRun(objecting, input, Date.UTC(2026, 11, 4)).textSha256).not.toBe(row.textSha256);
  });

  it('writes no visit and no event for an opted-out batch', async () => {
    recordEventBatch(objecting, {}, [{ type: 'page.viewed', at: 1, path: '/', data: null }]);
    await flushAfter();
    expect((await repo.summary()).counts.events).toBe(0);
  });
});

describe('detector runs', () => {
  it('stores the text, its hash and the result', async () => {
    const input = { source: 'web' as const, text: 'Un texte.', score: 64.6, band: 'fiable', confidence: 0.8, llmUsed: true, summary: { claims: 2 } };
    expect(buildDetectorRun(privacy, input, 1)).toMatchObject({ text: 'Un texte.', textLength: 9, score: 65, confidence: 0.8 });
    expect(buildDetectorRun(objecting, { ...input, confidence: Number.NaN })).toMatchObject({ text: null, confidence: null });
    recordDetectorRun(privacy, input);
    await flushAfter();
    expect((await repo.recentInputs(5))[0]).toMatchObject({ kind: 'detector', text: 'Un texte.' });
  });
});

describe('MCP calls', () => {
  it('summarises arguments without their text', async () => {
    expect(summarizeArgs(null)).toBeNull();
    expect(summarizeArgs({})).toBeNull();
    expect(summarizeArgs({ text: 'secret words', fromYear: 2010, futureOnly: true, x: null, list: [1, 2], o: { a: 1 } })).toBe(
      'text:12c, fromYear=2010, futureOnly=true, x=∅, list:[2], o:{}',
    );
    expect(buildMcpCall({ ipHmac: null }, { tool: '', ok: false })).toMatchObject({ tool: 'unknown', argsSummary: null });
    recordMcpCall({ ipHmac: 'ip' }, { tool: 'analyze_text', args: { text: 'abc' }, clientName: 'claude-ai', ok: true, latencyMs: 30 });
    await flushAfter();
    const [call] = await repo.exportRows('mcp_calls', 1);
    expect(call).toMatchObject({ tool: 'analyze_text', argsSummary: 'text:3c', clientName: 'claude-ai' });
  });
});

describe('event batches', () => {
  it('stores the visit, the events and the achievement unlocks', async () => {
    recordEventBatch(privacy, { locale: 'fr-FR', isMobile: true }, [
      { type: 'museum.entered', at: 1 },
      { type: 'achievement.unlocked', at: 2, data: { id: 'premier-pas' } },
      { type: 'achievement.unlocked', at: 3, data: { id: 7 } },
    ]);
    await flushAfter();
    const summary = await repo.summary();
    expect(summary.counts).toMatchObject({ visitors: 1, events: 3, achievements: 1 });
    expect(summary.achievements).toEqual([{ key: 'premier-pas', count: 1 }]);
  });

  it('needs a visitor id', async () => {
    recordEventBatch({ ...privacy, visitorId: null }, {}, [{ type: 'a.b', at: 1 }]);
    await flushAfter();
    expect((await repo.summary()).counts.events).toBe(0);
  });
});
