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
  mat: { from: 0, to: 3.6 },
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
  fog: { color: '#CFE6EF', near: 15, far: 42 },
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
  column: {
    height: 2.2,
    plinth: [1.0, 0.22],
    shaftR: [0.31, 0.27],
    shaftH: 1.5,
    flutes: 8,
    abacus: 1.1,
    sinkDepth: 2.75,
  },
  emerge: { full: 13, gone: 30, labelFrom: 0.97 },
  float: { height: 0.32, bob: 0.06, period: 3 },
  hover: { turnSeconds: 6 },
  flight: { ms: 700, lift: 1.2 },
  scroll: { dropEnd: 0.12, walkEnd: 0.92, walkEndD: 42.5, lengthVh: 1200, dampLambda: 4 },
  /** The page is flat (90°, exactly on the mat) when the cross-fade starts at p 0.1. */
  drop: { maxAngleDeg: 90, fadeFrom: 0.1 },
  arrival: { darkness: 0.86, seconds: 1.2, triggerR: 6 },
} as const;

export type SceneConfig = typeof SCENE;
