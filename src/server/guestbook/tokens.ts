import { z } from 'zod';
import { counterStore, sign, verify } from '@/server/security';
import type { GuestbookVerdict } from '@/modules/guestbook/entry';

/**
 * The two signed tokens of the MCP guestbook flow.
 * - The pass token: handed out by `guard_answer` when a game is over; it carries that game's verdict, and one pass
 *   signs the guestbook once.
 * - The confirmation token: handed out by the first `sign_guestbook` call with the previewed text; the second call
 *   writes exactly that text, and only within a few minutes.
 */

export const PASS_PURPOSE = 'guestbook-pass';
export const CONFIRM_PURPOSE = 'guestbook-confirm';
export const PASS_TTL_S = 60 * 60;
export const CONFIRM_TTL_S = 10 * 60;

const PassData = z.object({ g: z.string().min(1).max(80), k: z.enum(['human', 'machine', 'unknown']), c: z.number().min(0).max(100) });
const ConfirmData = z.object({
  g: z.string().min(1).max(80),
  k: z.enum(['human', 'machine', 'unknown']),
  c: z.number().min(0).max(100),
  n: z.string().max(200),
  m: z.string().max(1200),
});

export interface GuardPass {
  gameId: string;
  kind: Exclude<GuestbookVerdict, 'none'>;
  confidence: number;
}

export const issuePassToken = (pass: GuardPass, now = Date.now()): string =>
  sign(PASS_PURPOSE, { g: pass.gameId, k: pass.kind, c: pass.confidence }, { ttlS: PASS_TTL_S, now });

export function readPassToken(token: unknown, now = Date.now()): GuardPass | null {
  const checked = verify(PASS_PURPOSE, token, { now });
  const data = checked.ok ? PassData.safeParse(checked.data) : null;
  return data?.success ? { gameId: data.data.g, kind: data.data.k, confidence: data.data.c } : null;
}

export interface Preview {
  pass: GuardPass;
  name: string;
  message: string;
}

export const issueConfirmToken = ({ pass, name, message }: Preview, now = Date.now()): string =>
  sign(CONFIRM_PURPOSE, { g: pass.gameId, k: pass.kind, c: pass.confidence, n: name, m: message }, { ttlS: CONFIRM_TTL_S, now });

export function readConfirmToken(token: unknown, now = Date.now()): Preview | null {
  const checked = verify(CONFIRM_PURPOSE, token, { now });
  const data = checked.ok ? ConfirmData.safeParse(checked.data) : null;
  if (!data?.success) return null;
  const { g, k, c, n, m } = data.data;
  return { pass: { gameId: g, kind: k, confidence: c }, name: n, message: m };
}

const spentKey = (gameId: string) => `guestbook-pass:${gameId}`;

/** Whether this game's one signature is already used. */
export async function isPassSpent(gameId: string, now = Date.now()): Promise<boolean> {
  return (await counterStore().get(spentKey(gameId), now)) > 0;
}

/**
 * Spends the game's one signature, atomically: the first caller gets `true`, every other one (a replay, a parallel
 * call, the website after MCP) gets `false`. Hand it back with `releasePass` if the write then fails.
 */
export async function claimPass(gameId: string, now = Date.now()): Promise<boolean> {
  const store = counterStore();
  const ttl = PASS_TTL_S * 1000 * 2;
  if ((await store.incr(spentKey(gameId), 1, ttl, now)) === 1) return true;
  await store.incr(spentKey(gameId), -1, ttl, now); // the loser undoes its own count, so the owner's release still frees the pass
  return false;
}

/** Gives the signature back after a failed write, so the same pass can try again. */
export async function releasePass(gameId: string, now = Date.now()): Promise<void> {
  await counterStore().incr(spentKey(gameId), -1, PASS_TTL_S * 1000 * 2, now);
}

export const PASS_SPENT_TEXT = 'Cette partie a déjà signé le livre d’or : une signature par partie.';
