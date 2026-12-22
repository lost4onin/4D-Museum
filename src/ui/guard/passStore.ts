import { createStore } from '@/lib/store';
import { GUARD_SEEN_KEY, PASS_KEY, parsePass, type VisitorPass } from '@/modules/guard/pass';

/** The visitor pass for this browser, mirrored in localStorage. */
export const passStore = createStore<VisitorPass | null>(null);

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Reads the stored pass once on the client. */
export function loadPass() {
  passStore.set(parsePass(storage()?.getItem(PASS_KEY) ?? null));
}

export function savePass(pass: VisitorPass) {
  passStore.set(pass);
  try {
    storage()?.setItem(PASS_KEY, JSON.stringify(pass));
  } catch {
    // Private mode or full storage: the pass still lives for this visit.
  }
}

const PASS_TOKEN_KEY = 'musee2046.pass-token';

/** The signed proof of the last verdict, kept beside the pass; the guestbook sends it back. */
export function savePassToken(token: string | null) {
  try {
    if (token) storage()?.setItem(PASS_TOKEN_KEY, token);
    else storage()?.removeItem(PASS_TOKEN_KEY);
  } catch {
    // Same as above.
  }
}

export function loadPassToken(): string | null {
  try {
    return storage()?.getItem(PASS_TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export function guardSeen(): boolean {
  return storage()?.getItem(GUARD_SEEN_KEY) === '1';
}

export function markGuardSeen() {
  try {
    storage()?.setItem(GUARD_SEEN_KEY, '1');
  } catch {
    // Same as above.
  }
}
