/**
 * Privacy choices on the visitor's side, kept in localStorage (no cookie):
 * - an anonymous visitor id, random, made here, never derived from the device;
 * - the « Ne pas conserver mes données » opt-out;
 * - Global Privacy Control (`navigator.globalPrivacyControl`), honoured like the opt-out.
 */

export const VISITOR_KEY = 'musee.visitor.v1';
export const OPT_OUT_KEY = 'musee.privacy.optout.v1';
/** Fired on `window` when the opt-out changes, so running telemetry stops at once. */
export const PRIVACY_EVENT = 'musee:privacy';

export const VISITOR_HEADER = 'x-visitor';
export const OPT_OUT_HEADER = 'x-musee-optout';

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // storage blocked
  }
}

function randomId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** This browser's visitor id, created on first use. Null when storage is unavailable. */
export function getVisitorId(store: StorageLike | null = storage()): string | null {
  if (!store) return null;
  try {
    const known = store.getItem(VISITOR_KEY);
    if (known && UUID.test(known)) return known;
    const id = randomId();
    store.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return null;
  }
}

/** Global Privacy Control, as the browser reports it. */
export function hasGlobalPrivacyControl(nav: unknown = typeof navigator === 'undefined' ? undefined : navigator): boolean {
  return (nav as { globalPrivacyControl?: boolean } | undefined)?.globalPrivacyControl === true;
}

export function getOptOut(store: StorageLike | null = storage()): boolean {
  try {
    return store?.getItem(OPT_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setOptOut(value: boolean, store: StorageLike | null = storage()): void {
  try {
    if (value) store?.setItem(OPT_OUT_KEY, '1');
    else store?.removeItem(OPT_OUT_KEY);
  } catch {
    // storage blocked: nothing to remember
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PRIVACY_EVENT, { detail: { optedOut: value } }));
}

/** True when the visitor objected, by the toggle or by GPC. */
export function isOptedOut(): boolean {
  return getOptOut() || hasGlobalPrivacyControl();
}

/**
 * Headers to add to the museum's own API calls (guard, detector) so the server can link a text to
 * the anonymous visitor and knows whether it may keep the text.
 */
export function telemetryHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  const id = getVisitorId();
  if (id) headers[VISITOR_HEADER] = id;
  if (isOptedOut()) headers[OPT_OUT_HEADER] = '1';
  return headers;
}
