import { z } from 'zod';
import type { HitResult, Repository } from '@/server/db';
import { crossOriginRejected } from '@/server/security';

/** `POST /api/events` body: one batch from `src/lib/telemetry` (sent as JSON or as a text/plain beacon). */

export const MAX_BODY_BYTES = 16_384;
export const MAX_EVENTS = 25;

const Scalar = z.union([z.string().max(120), z.number(), z.boolean()]);

export const WireEventSchema = z.object({
  type: z
    .string()
    .max(40)
    .regex(/^[a-z]+(?:\.[a-z]+)+$/),
  at: z.number().int().nonnegative(),
  path: z
    .string()
    .max(120)
    .regex(/^\/[\w\-/.~%]*$/)
    .optional(),
  data: z
    .record(z.string().max(40), Scalar)
    .refine((data) => Object.keys(data).length <= 8, 'too many fields')
    .optional(),
});

export const EventBatchSchema = z.object({
  visitorId: z.uuid(),
  locale: z.string().max(20).optional(),
  mobile: z.boolean().optional(),
  events: z.array(WireEventSchema).min(1).max(MAX_EVENTS),
});

export type EventBatch = z.infer<typeof EventBatchSchema>;

export const ForgetSchema = z.object({ visitorId: z.uuid() });

/**
 * Same-site only: a cross-site page may not write into a visitor's history. Same rule as the other POST routes
 * (`Sec-Fetch-Site: cross-site` and `Origin: null` are refused, an Origin must be the site's own).
 */
export function isSameOrigin(request: Request): boolean {
  try {
    return !crossOriginRejected(request);
  } catch {
    return false;
  }
}

/** Without a trusted IP header every client shares one bucket, so its ceiling is a multiple of one visitor's. */
export const SHARED_BUCKET_FACTOR = 10;

/**
 * Two keys, the network first: one bucket per IP (`ipHmac`), then one per visitor id as a second key. A client that
 * mints fresh visitor ids still meets its IP's ceiling; with no known IP (dev, hosts without a trusted proxy) all
 * clients share one bucket with a ceiling `SHARED_BUCKET_FACTOR` times higher, never an id the client picks.
 */
export async function hitIpThenVisitor(
  repo: Pick<Repository, 'hit'>,
  prefix: string,
  ipHmac: string | null,
  visitorId: string,
  { windowMs, limit }: { windowMs: number; limit: number },
): Promise<HitResult> {
  const byIp = await repo.hit(`${prefix}:ip:${ipHmac ?? 'unknown'}`, windowMs, ipHmac ? limit : limit * SHARED_BUCKET_FACTOR);
  if (!byIp.ok) return byIp;
  return repo.hit(`${prefix}:visitor:${visitorId.toLowerCase()}`, windowMs, limit);
}

/** Reads at most `max` bytes of body; null when larger or unreadable. */
export async function readCappedBody(request: Request, max = MAX_BODY_BYTES): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > max) return null;
  try {
    const text = await request.text();
    return new TextEncoder().encode(text).length > max ? null : text;
  } catch {
    return null;
  }
}
