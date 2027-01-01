/**
 * A body on a plane, pulled along it by a thread over a pulley with a hanging pan. x is along the plane towards the pulley; `slope` is + when the plane
 * drops towards the pulley; `phi` is + when the thread climbs away from the plane towards the pulley. Forces in newtons, masses in kg.
 */
export function dragForces({ m, p, slope = 0, phi = 0, eta = 1, jerk = 0, g = 9.81 }) {
  const T = p * g * eta * (1 + jerk);
  return { T, N: m * g * Math.cos(slope) - T * Math.sin(phi), D: T * Math.cos(phi) + m * g * Math.sin(slope) };
}

/**
 * One step. Friction: at rest up to muS·N + resist, moving muK·N + resist, against the motion (`resist` is a pulley's or bearing's constant drag, N).
 * Returns { x, v, a, event } — event 'BREAK' when it starts, 'SETTLE' when it stops by itself, 'HIT' at the pulley end, 'FOOT' at the other.
 */
export function dragStep({ m, p, slope = 0, phi = 0, muK, muS, x, v, dt, lo = 0, hi = 0.4, eta = 1, jerk = 0, g = 9.81, resist = 0, shaken = false }) {
  if (v === 0) {
    const f = dragForces({ m, p, slope, phi, eta, jerk, g });
    const limit = (shaken ? muK * 1.004 : muS) * f.N + resist;
    if (Math.abs(f.D) <= limit) return { x, v: 0, a: 0, event: null };
    const dir = Math.sign(f.D);
    if ((dir > 0 && x >= hi - 1e-9) || (dir < 0 && x <= lo + 1e-9)) return { x, v: 0, a: 0, event: null };
    return { x, v: 1e-4 * dir, a: 0, event: 'BREAK' };
  }
  const dir = Math.sign(v); const e = dir > 0 ? eta : 1 / eta;
  const c = Math.cos(phi);
  const N = m * g * Math.cos(slope) - p * g * e * Math.sin(phi);
  const a = (p * g * e * c + m * g * Math.sin(slope) - dir * (muK * N + resist)) / (m + p * e * c);
  let nv = v + a * dt;
  if (Math.sign(nv) !== dir) return { x: x + (v / 2) * dt, v: 0, a: 0, event: 'SETTLE' };
  let nx = x + ((v + nv) / 2) * dt;
  if (nx >= hi) return { x: hi, v: 0, a, event: 'HIT' };
  if (nx <= lo) return { x: lo, v: 0, a, event: 'FOOT' };
  return { x: nx, v: nv, a, event: null };
}

/** What the eye makes of it: speed changing fast, steady, or dying. Signed `a` in the direction of travel. */
export const slideKind = (a, v) => { const along = a * (Math.sign(v) || 1); return along > 0.06 ? 'running' : along < -0.03 ? 'slowing' : 'steady'; };

/** A drag machine: a body at rest, sliding, or against an end stop. */
export const DRAG_MACHINE = {
  initial: 'rest',
  states: {
    rest: { on: { BREAK: 'sliding' } },
    sliding: { on: { SETTLE: 'rest', HIT: 'stopped', FOOT: 'stopped' } },
    stopped: {},
  },
  on: { BRING_BACK: 'rest' },
};
