/**
 * Critically damped springs (D. Holden, "Spring-It-On"): no overshoot, continuous velocity, and exact for any frame
 * time, so the motion is the same at 30, 60 or 144 fps. `halflife` is the time, in seconds, to cover half the distance.
 */
export interface SpringState {
  x: number;
  v: number;
}

const halflifeToDamping = (halflife: number) => (2 * Math.LN2) / (halflife + 1e-5);

/** One step of a critically damped spring toward `goal`. */
export function springStep(x: number, v: number, goal: number, halflife: number, dt: number): SpringState {
  const y = halflifeToDamping(halflife);
  const j0 = x - goal;
  const j1 = v + j0 * y;
  const e = Math.exp(-y * dt);
  return { x: e * (j0 + j1 * dt) + goal, v: e * (v - j1 * y * dt) };
}

/**
 * The same spring with a speed cap: when the spring would move faster than `maxSpeed`, it cruises at that speed toward
 * the goal instead, and it never passes the goal. That is the long, steady glide of a fling.
 */
export function springStepCapped(
  x: number,
  v: number,
  goal: number,
  halflife: number,
  dt: number,
  maxSpeed: number,
): SpringState {
  const next = springStep(x, v, goal, halflife, dt);
  // Arriving fast (after a fling), the spring would swing past the goal: land on it instead.
  if (Math.sign(goal - x) * Math.sign(goal - next.x) < 0) return { x: goal, v: 0 };
  if (Math.abs(next.v) <= maxSpeed) return next;
  const dir = Math.sign(goal - x) || Math.sign(next.v);
  const step = Math.min(Math.abs(goal - x), maxSpeed * dt);
  return { x: x + dir * step, v: dir * maxSpeed };
}

/** Within `eps` of the goal and nearly still: snap to rest, so the pose is exactly a function of the goal. */
export function settle(s: SpringState, goal: number, eps = 1e-4): SpringState {
  return Math.abs(s.x - goal) < eps && Math.abs(s.v) < eps * 10 ? { x: goal, v: 0 } : s;
}
