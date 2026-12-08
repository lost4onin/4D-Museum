// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createMemoryRepository, tally } from './memory';
import { repositoryContract } from './repository.test.helper';

repositoryContract('memory', () => createMemoryRepository());

describe('memory repository details', () => {
  it('tallies values, most frequent first, ignoring empty ones', () => {
    expect(tally(['b', 'a', null, 'b', undefined, ''])).toEqual([
      { key: 'b', count: 2 },
      { key: 'a', count: 1 },
    ]);
    expect(tally(['x', 'y', 'z'], 2)).toHaveLength(2);
  });

  it('keeps known visitor fields when a later visit omits them', async () => {
    const repo = createMemoryRepository(() => 5);
    const id = '33333333-3333-4333-8333-333333333333';
    await repo.recordVisit({ visitorId: id, optedOut: false, locale: 'fr', isMobile: true, ipHmac: 'h' });
    await repo.recordVisit({ visitorId: id, optedOut: true });
    const [row] = await repo.exportRows('visitors', 1);
    expect(row).toMatchObject({ locale: 'fr', isMobile: true, ipHmac: 'h', optedOut: true, firstSeen: 5, lastSeen: 5 });
  });

  it('caps stored rows', async () => {
    const repo = createMemoryRepository();
    await repo.recordEvents(Array.from({ length: 5100 }, (_, i) => ({ visitorId: null, type: 'a.b', at: i })));
    expect((await repo.summary()).counts.events).toBe(5000);
  });
});
