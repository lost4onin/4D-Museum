/**
 * The Brandak designs and where they go (docs/brandak/note.md). Every path is under public/brandak/; the guard and
 * detector sessions take their empty states and seal from here.
 */
export const BRANDAK = {
  logo: '/brandak/logo-symbol.svg',
  qr: '/brandak/qr-site.svg',
  onboarding: {
    tap: '/brandak/onboarding-tap.svg',
    hint: '/brandak/onboarding-hint.svg',
    map: '/brandak/onboarding-map.svg',
    explore: '/brandak/onboarding-explore.svg',
  },
  /** The repurposed design: a "first step" medal becomes the seal of the visitor pass the guard hands out. */
  passMedal: '/brandak/pass-medal.svg',
  empty: {
    /** Detector, before any analysis. */
    search: '/brandak/empty-search.svg',
    /** Guard before the questioning, and an empty guestbook. */
    messages: '/brandak/empty-messages.svg',
    /** "Le Gardien est hors ligne" when the AI does not answer, and no 3D. */
    offline: '/brandak/empty-offline.svg',
    /** AI rate-limited: "Le musée reprend son souffle". */
    maintenance: '/brandak/maintenance.svg',
  },
  error404: '/brandak/error-404.svg',
  error500: '/brandak/error-500.svg',
  rocket: '/brandak/icon-rocket.svg',
  splash: '/brandak/splash.webp',
} as const;
