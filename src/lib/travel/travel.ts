/**
 * Travel between works (R3 §3.6, design amendment 9). A short jump glides on the camera spring; a long one becomes a
 * « voyage »: one ramp into soft white light, the camera moved under it, then a forward arrival as the light clears.
 * Every function here is pure: the page and the camera rig read the same frame for the same time.
 */

export const TRAVEL = {
  /** Jumps up to this many metres glide on the camera spring (capped at 14 m/s, so about a second at most). */
  springMax: 14,
  /** How long a spring glide takes before the cartel opens: `glideMsPerM` per metre, clamped. */
  glideMsPerM: 156,
  glideMsMin: 600,
  glideMsMax: 2200,
  /** Forward voyages lean in first: the camera moves this far on a cubic-in while the light rises. */
  preRollM: 2.5,
  /** The light rises over at least 600 ms (800 ms out of the dark arrival), to at most 85 % white: WCAG 2.3.1-safe. */
  inMs: 600,
  inDarkMs: 800,
  overlayMax: 0.85,
  /** Held at full light while the camera moves to the destination. */
  holdMs: 250,
  /** The light clears over `revealMs` while the camera walks the last `arriveFromM` metres in `arriveMs`. */
  revealMs: 700,
  arriveFromM: 5,
  arriveMs: 1400,
  /** Exposure follows the light: up to this factor at full white. */
  exposurePeak: 2.4,
  /** The white light never comes back within 3 s: a second long jump that soon is a plain cut. */
  flashGapMs: 3000,
  /** Any input during a travel ends it: the light clears in this time. */
  skipMs: 200,
  /** Reduced motion: a 200 ms cross-fade in, the swap, 200 ms out. */
  fadeMs: 200,
  /** A plain cut opens the cartel after this. */
  cutMs: 300,
} as const;

/** spring: glide on the camera spring · voyage: through the light · fade: reduced-motion cross-fade · cut: no light. */
export type TravelMode = 'spring' | 'voyage' | 'fade' | 'cut';

export interface TravelOptions {
  reduced: boolean;
  /** Time since the last white light started (Infinity if none). */
  sinceFlashMs: number;
  /** Either end is in the dark arrival: a slower ramp, through navy instead of white. */
  dark?: boolean;
}

export interface TravelPlan {
  mode: TravelMode;
  fromD: number;
  toD: number;
  forward: boolean;
  /** Time to full light (voyage and fade). */
  inMs: number;
  totalMs: number;
  tint: 'quartz' | 'navy';
  /** The HUD counts the years during the travel (otherwise it follows the camera). */
  countsYears: boolean;
}

export interface TravelFrame {
  /** Camera distance to force this frame, or null to let the camera spring follow the scroll. */
  d: number | null;
  /** Light overlay opacity, 0 to `overlayMax`. */
  overlay: number;
  /** Factor on the renderer's exposure. */
  exposure: number;
  /** 0 → 1: how far the HUD year has counted from the start year to the destination's. */
  yearT: number;
  /** The scroll must be at the destination from this frame on. */
  swap: boolean;
  done: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const REST: TravelFrame = { d: null, overlay: 0, exposure: 1, yearT: 1, swap: true, done: true };

/** How a jump of `delta` metres travels. */
export function travelMode(delta: number, opts: TravelOptions): TravelMode {
  if (Math.abs(delta) <= TRAVEL.springMax) return 'spring';
  if (opts.sinceFlashMs < TRAVEL.flashGapMs) return 'cut';
  return opts.reduced ? 'fade' : 'voyage';
}

/** Time a spring glide of `delta` metres is given before the cartel opens. */
export function glideMs(delta: number): number {
  const a = Math.abs(delta);
  if (a < 0.5) return 0;
  return Math.min(TRAVEL.glideMsMax, Math.max(TRAVEL.glideMsMin, TRAVEL.glideMsPerM * a));
}

/** The plan of a travel from camera distance `fromD` to `toD`. */
export function planTravel(fromD: number, toD: number, opts: TravelOptions): TravelPlan {
  const delta = toD - fromD;
  const mode = travelMode(delta, opts);
  const base = { mode, fromD, toD, forward: delta >= 0, tint: opts.dark ? 'navy' : 'quartz' } as const;
  switch (mode) {
    case 'spring':
      return { ...base, inMs: 0, totalMs: glideMs(delta), countsYears: false };
    case 'cut':
      return { ...base, inMs: 0, totalMs: TRAVEL.cutMs, countsYears: false };
    case 'fade':
      return { ...base, inMs: TRAVEL.fadeMs, totalMs: 2 * TRAVEL.fadeMs, countsYears: true };
    case 'voyage': {
      const inMs = opts.dark ? TRAVEL.inDarkMs : TRAVEL.inMs;
      return { ...base, inMs, totalMs: inMs + TRAVEL.holdMs + TRAVEL.arriveMs, countsYears: true };
    }
  }
}

function fadeFrame(plan: TravelPlan, t: number): TravelFrame {
  const swap = t >= plan.inMs;
  const k = swap ? 1 - clamp01((t - plan.inMs) / plan.inMs) : clamp01(t / plan.inMs);
  return { d: swap ? plan.toD : null, overlay: TRAVEL.overlayMax * k, exposure: 1, yearT: swap ? 1 : 0, swap, done: false };
}

function voyageFrame(plan: TravelPlan, t: number): TravelFrame {
  const holdEnd = plan.inMs + TRAVEL.holdMs;
  const yearT = easeInOutCubic(clamp01(t / holdEnd));
  const peak = TRAVEL.exposurePeak - 1;
  if (t < plan.inMs) {
    const k = clamp01(t / plan.inMs);
    const d = plan.forward ? plan.fromD + TRAVEL.preRollM * k ** 3 : plan.fromD;
    return { d, overlay: TRAVEL.overlayMax * k * k, exposure: 1 + peak * k ** 3, yearT, swap: false, done: false };
  }
  const start = plan.toD - TRAVEL.arriveFromM;
  if (t < holdEnd) {
    return { d: start, overlay: TRAVEL.overlayMax, exposure: TRAVEL.exposurePeak, yearT, swap: true, done: false };
  }
  const walk = easeOutCubic(clamp01((t - holdEnd) / TRAVEL.arriveMs));
  const light = 1 - easeOutCubic(clamp01((t - holdEnd) / TRAVEL.revealMs));
  return {
    d: start + TRAVEL.arriveFromM * walk,
    overlay: TRAVEL.overlayMax * light,
    exposure: 1 + peak * light,
    yearT: 1,
    swap: true,
    done: false,
  };
}

/** The travel's frame `t` ms after it started. */
export function travelFrame(plan: TravelPlan, t: number): TravelFrame {
  if (t >= plan.totalMs) return REST;
  switch (plan.mode) {
    case 'spring':
    case 'cut':
      return { ...REST, done: false };
    case 'fade':
      return fadeFrame(plan, Math.max(0, t));
    case 'voyage':
      return voyageFrame(plan, Math.max(0, t));
  }
}

/** A travel skipped by any input: the camera is released at once and the light clears from where it was. */
export function skipFrame(at: TravelFrame, sinceSkipMs: number): TravelFrame {
  const k = clamp01(sinceSkipMs / TRAVEL.skipMs);
  if (k >= 1) return REST;
  return { d: null, overlay: at.overlay * (1 - k), exposure: 1 + (at.exposure - 1) * (1 - k), yearT: 1, swap: true, done: false };
}

/** Whether the travel shows the white light (and so starts the 3 s no-repeat window). */
export const flashes = (plan: TravelPlan) => plan.mode === 'voyage' || plan.mode === 'fade';
