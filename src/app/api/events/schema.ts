import { z } from 'zod';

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

/** Same-site only: a cross-site page may not write into a visitor's history. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // same-origin navigations and some beacons omit it
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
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
