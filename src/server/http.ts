/**
 * Consistent JSON answers for the API routes: `{ error, code }` with an in-character French message, never a stack.
 */

export type ErrorCode =
  | 'unsupported-media-type'
  | 'cross-origin'
  | 'too-large'
  | 'unreadable'
  | 'invalid'
  | 'rate-limited'
  | 'internal';

export const MESSAGES: Record<ErrorCode, string> = {
  'unsupported-media-type': 'Le musée ne lit que le JSON.',
  'cross-origin': 'Cette porte ne s’ouvre que depuis le musée.',
  'too-large': 'Ce message est trop long pour franchir la porte.',
  unreadable: 'Requête illisible.',
  invalid: 'Requête invalide.',
  'rate-limited': 'Trop de visites d’un coup. Reprenez votre souffle, puis réessayez.',
  internal: 'Le musée a trébuché. Réessayez dans un instant.',
};

const STATUS: Record<ErrorCode, number> = {
  'unsupported-media-type': 415,
  'cross-origin': 403,
  'too-large': 413,
  unreadable: 400,
  invalid: 400,
  'rate-limited': 429,
  internal: 500,
};

export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

/** `extra` adds fields next to `error` and `code` (the guard sets `restart: true` when the game cannot go on). */
export function jsonError(code: ErrorCode, message: string = MESSAGES[code], headers: Record<string, string> = {}, extra: Record<string, unknown> = {}): Response {
  return Response.json({ error: message, code, ...extra }, { status: STATUS[code], headers: { ...NO_STORE, ...headers } });
}

export function tooMany(retryAfterS: number, message: string = MESSAGES['rate-limited']): Response {
  return jsonError('rate-limited', message, { 'Retry-After': String(Math.max(1, Math.ceil(retryAfterS))) });
}

export function json(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, { ...init, headers: { ...NO_STORE, ...(init.headers as Record<string, string> | undefined) } });
}
