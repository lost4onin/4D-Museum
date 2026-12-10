/** Coach marks: one-line hints shown once, just when the gesture is needed. */
export type CoachId = 'scroll' | 'click' | 'drag';

export const COACH_KEY_PREFIX = 'musee2046:coach:';

const COPY: Record<CoachId, { pointer: string; touch: string }> = {
  scroll: { pointer: 'Défilez pour avancer', touch: 'Faites glisser vers le haut pour avancer' },
  click: { pointer: 'Cliquez une œuvre pour l’examiner', touch: 'Touchez une œuvre pour l’examiner' },
  drag: { pointer: 'Glissez pour la tourner', touch: 'Faites glisser pour la tourner' },
};

export function coachCopy(id: CoachId, touch: boolean): string {
  return touch ? COPY[id].touch : COPY[id].pointer;
}

/** True on devices that can't hover (phones, tablets). */
export function isTouch(win: Window | undefined = typeof window === 'undefined' ? undefined : window): boolean {
  if (!win || typeof win.matchMedia !== 'function') return false;
  return win.matchMedia('(hover: none)').matches;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

const shownThisVisit = new Set<CoachId>();

export function coachSeen(id: CoachId): boolean {
  if (shownThisVisit.has(id)) return true;
  return storage()?.getItem(COACH_KEY_PREFIX + id) === '1';
}

export function markCoach(id: CoachId) {
  shownThisVisit.add(id);
  try {
    storage()?.setItem(COACH_KEY_PREFIX + id, '1');
  } catch {
    // Private browsing: the hint may come back next visit, which is harmless.
  }
}

/** Test helper: forget what was shown. */
export function resetCoach() {
  shownThisVisit.clear();
}

/** Which scroll hint applies: the first column is « up » once the camera is within 20 m of it. */
export const COACH_CLICK_RANGE_M = 20;

export function columnIsUp(cameraD: number, firstD: number): boolean {
  return firstD - cameraD <= COACH_CLICK_RANGE_M && firstD - cameraD > -2;
}
