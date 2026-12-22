/**
 * Every number of the 3D scene, in metres and seconds unless noted.
 * Source: docs/design/HANDOFF.md §2 and mockup_renderer.py in ../musee-design-reference/ (outside the repo).
 * Road distance `d` runs from the hinge (d = 0, the landing's bottom edge) toward the horizon.
 */
export const SCENE = {
  eyeHeight: 1.8,
  floorY: -1.8,
  vfovLandscapeDeg: 60,
  minHfovDeg: 66,
  road: {
    start: 3.6,
    hwMin: 2.4,
    hwMax: 3.4,
    innerOffset: 0.2,
    outerLine: 0.05,
    innerLine: 0.025,
    guideX: 1.9,
    crossbarEvery: 3,
    diamondEvery: 6,
    near: '#A3203F',
    far: '#3E0716',
  },
  /** The landing mat lies from `from` to `to`; once the walk starts it fades out over `fadeM` metres. */
  mat: { from: 0, to: 3.6, fadeM: 1.2 },
  floor: { tile: 1.5, color: '#F4F2EE' },
  sky: {
    stops: [
      [0, '#070D26'],
      [0.55, '#16265A'],
      [0.88, '#4E78A8'],
      [1, '#9ED8EE'],
    ],
    starsUpper: 0.7,
  },
  haze: ['#9ED8EE', '#EAF4F8'],
  /** The fog is the colour of the haze at the horizon, so the floor dissolves into the sky with no band. */
  fog: { color: '#DCECF2', near: 15, far: 42 },
  /** Warm glow of the setting light at the vanishing point, the end of the road. */
  sun: { color: '#FFE3B8', width: 0.34, heightPx: 70, strength: 0.75 },
  /** Render pipeline: neutral tone mapping, a generated dusk environment, depth range ending inside the fog. */
  render: {
    exposure: 1,
    near: 0.3,
    far: 120,
    envIntensity: 0.75,
    dprDesktop: 2,
    dprMobile: 1.5,
  },
  gold: '#FFA51F',
  exhibits: {
    baseYear: 2006,
    firstD: 4.6,
    /** The last side column, a step before the final item. */
    lastD: 43.6,
    pillarX: 4.6,
    finalD: 48,
    futureAfterYear: 2026,
  },
  /** Ionic order, 2.2 m to the top of the abacus (base at y = 0). Lower shaft diameter D = 0.52 m. */
  column: {
    height: 2.2,
    plinth: 0.86,
    shaftR: 0.26,
    shaftFrom: 0.33,
    shaftTo: 1.83,
    /** The shaft's radius shrinks by this fraction at the top, on a convex curve from a third of its height. */
    entasis: 0.14,
    flutes: 24,
    abacus: 0.74,
    sinkDepth: 3.1,
  },
  /**
   * u = emergence progress, 0 at `gone` m, 1 at `full` m; the column rises on easeOutCubic(u) through a critically damped
   * spring (halflives in s); the item lifts off once u ≥ `itemFrom` (column 91 % up) with a Back.Out overshoot.
   */
  emerge: { full: 13, gone: 30, itemFrom: 0.55, back: 1.70158, labelFromU: 0.98, springUp: 0.2, springDown: 0.14 },
  float: { height: 0.32, bob: 0.06, period: 3, periodSpread: 0.6 },
  hover: { turnSeconds: 6, easeIn: 0.5 },
  /** The walk's camera follows the scroll through a critically damped spring capped at `maxSpeed` m/s. */
  camera: { halflife: 0.2, halflifeReduced: 0.06, maxSpeed: 14, snapBeyond: 20 },
  flight: { ms: 700, lift: 1.2 },
  scroll: { dropEnd: 0.12, walkEnd: 0.92, walkEndD: 42.5, lengthVh: 1200 },
  /** The page is flat (90°, exactly on the mat) when the cross-fade starts at p 0.1. */
  drop: { maxAngleDeg: 90, fadeFrom: 0.1 },
  arrival: {
    darkness: 0.78,
    seconds: 1.2,
    triggerR: 6,
    /** Theatre cue: the museum dims over `easeSeconds` (ease-in-out), then the spot opens `spotDelay` later over `spotRamp`. */
    easeSeconds: 2.6,
    spotDelay: 0.25,
    spotRamp: 0.6,
    spotOff: 0.35,
  },
} as const;

export type SceneConfig = typeof SCENE;
