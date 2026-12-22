import { beforeEach, describe, expect, it } from 'vitest';
import { createMemoryRepository, type Repository } from '@/server/db';
import { claimPass, releasePass } from './tokens';
import { signGuestbook, untrustedCeiling } from './service';

let repo: Repository;
let n = 0;
const sign = (over: Partial<Parameters<typeof signGuestbook>[0]> = {}, now = Date.now()) =>
  signGuestbook({ name: 'Ada', message: `Un message ${++n} ${now}`, verdict: 'none', origin: 'human', ipKey: `ip-${n}`, who: `v-${n}`, ...over }, repo, now);

beforeEach(() => {
  repo = createMemoryRepository();
});

describe('signGuestbook', () => {
  it('without a trusted IP, one visitor’s limit does not block the others', async () => {
    const day = Date.now() + n * 1000;
    const mine = `visitor-a-${day}`;
    for (let i = 0; i < 3; i++) expect((await sign({ ipKey: 'unknown', who: mine })).ok).toBe(true);
    expect(await sign({ ipKey: 'unknown', who: mine })).toMatchObject({ ok: false, reason: 'rate-limited' });
    expect((await sign({ ipKey: 'unknown', who: `visitor-b-${day}` })).ok).toBe(true);
  });

  it('keeps a site-wide ceiling for the no-IP case', async () => {
    const at = Date.UTC(2031, 0, 1);
    for (let i = 0; i < 300; i++) await untrustedCeiling.check('human', at);
    expect(await sign({ ipKey: 'unknown', who: `fresh-${at}` }, at)).toMatchObject({ ok: false, reason: 'rate-limited' });
  });

  it('refuses the same text twice, whatever the case or punctuation', async () => {
    const text = `Magnifique ${Date.now()}`;
    expect((await sign({ message: text })).ok).toBe(true);
    expect(await sign({ message: `${text.toUpperCase()} !!` })).toMatchObject({ ok: false, problem: 'duplicate' });
  });

  it('stores a different fingerprint on another day for a signer who opted out', async () => {
    const day1 = Date.UTC(2032, 5, 1, 10);
    const day2 = day1 + 86_400_000;
    const hashes: Array<string | null | undefined> = [];
    const original = repo.addGuestbookEntry.bind(repo);
    repo.addGuestbookEntry = (entry) => {
      hashes.push(entry.visitorHash);
      return original(entry);
    };
    await sign({ optedOut: true, who: 'same', ipKey: 'ip-same' }, day1);
    await sign({ optedOut: true, who: 'same', ipKey: 'ip-same' }, day2);
    await sign({ optedOut: false, who: 'other', ipKey: 'ip-other' }, day1);
    await sign({ optedOut: false, who: 'other', ipKey: 'ip-other' }, day2);
    expect(hashes[0]).not.toBe(hashes[1]);
    expect(hashes[2]).toBe(hashes[3]);
    expect(hashes[0]).not.toBe(hashes[2]);
  });
});

describe('claimPass', () => {
  it('lets one caller in, and hands the place back on release', async () => {
    const id = `claim-${Date.now()}`;
    expect(await claimPass(id)).toBe(true);
    expect(await claimPass(id)).toBe(false);
    await releasePass(id);
    expect(await claimPass(id)).toBe(true);
  });
});
