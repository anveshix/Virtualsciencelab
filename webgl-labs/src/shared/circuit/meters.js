/**
 * meters.js — what a moving-coil meter's needle does, and what a student takes from it. Pure.
 *
 * The needle is a damped second-order system pulled toward the angle the coil's current calls for (θ″ = ω₀²(θ_target − θ) − 2ζω₀θ′), held by the stops at the
 * ends of the scale, and — as in any real instrument — held by friction in its jewels when it has come to within a fraction of a division of where it
 * wants to be: it stops a little short, and a tap on the case frees it. A reading is made in DIVISIONS from the left end of the scale; what a division is worth
 * depends on the range the meter is switched to.
 */
import { gaussian } from '../numerics.js';

/** The two stops, as fractions of the scale's length: the needle rests a hair below zero, and can be driven a little beyond full scale. */
export const STOP_LO = -0.03; export const STOP_HI = 1.06;
/** Which side the eye is on, and how far a needle without a mirror seems to move for an eye to one side, in divisions. */
export const EYES = { left: -1, centre: 0, right: 1 };
export const PARALLAX_DIV = 0.5;

/** One step of the needle: `dt` seconds toward `target` (divisions), inside the stops of a scale of `n` divisions. */
export function needleStep(st, target, dt, n, { zeta = 0.85, w0 = 5.5, stick = 0.1 } = {}) {
  let { theta, vel } = st; const lo = STOP_LO * n; const hi = STOP_HI * n; const h = 0.01;
  for (let left = dt; left > 1e-9;) {
    const k = Math.min(h, left); left -= k;
    /* Friction in the pivots: within a tenth of a division of where it wants to be, and slow, the needle stays put — short of the target by up to `stick`. */
    if (Math.abs(vel) < 0.35 && Math.abs(target - theta) < stick) { vel = 0; continue; }
    vel += (w0 * w0 * (target - theta) - 2 * zeta * w0 * vel) * k; theta += vel * k;
    if (theta < lo) { theta = lo; vel = Math.max(0, -0.25 * vel); }
    if (theta > hi) { theta = hi; vel = Math.min(0, -0.25 * vel); }
  }
  return { theta, vel };
}

/** Is the needle still settling? (A reading taken now is a reading of a moving needle.) */
export const moving = (st, target) => Math.abs(st.vel) > 0.35 || Math.abs(target - st.theta) > 0.25;

/** A tap on the case: the needle jumps free of its jewels and settles on the target to within a few hundredths of a division (or against its stop, if the target is beyond it). */
export function tap(st, target, rng, n) {
  const theta = target + 0.03 * gaussian(rng);
  return { theta: n ? Math.min(STOP_HI * n, Math.max(STOP_LO * n, theta)) : theta, vel: 0 };   // a tapped needle that wants to be past a stop is against the stop: it cannot go through it
}

/**
 * What the student takes from the scale. The eye sees the needle displaced by parallax if it is not in line (the needle is read against its own image in a
 * mirror strip: when they coincide the eye is square on); the student estimates to a fifth of a division, a little uncertainly.
 */
export function readNeedle(theta, eye, rng) {
  const apparent = theta + (EYES[eye] ?? 0) * PARALLAX_DIV;
  const div = Math.round((apparent + 0.07 * gaussian(rng)) * 5) / 5;
  return { div, apparent };
}

/** The scale's marks, for the picture on the instrument, the picture in the panel and the check that reads one against the other. */
export function ticksOf(n, labelEvery, labelOf) {
  const out = [];
  for (let d = 0; d <= n; d += 1) out.push({ d, long: d % labelEvery === 0, mid: d % (labelEvery / 2) === 0, label: d % labelEvery === 0 ? labelOf(d) : null });
  return out;
}

/** The needle's angle in the picture, in degrees from the vertical: the scale sweeps from −SWEEP/2 at zero to +SWEEP/2 at full scale. */
export const SWEEP = 84;
export const angleOf = (div, n) => (div / n - 0.5) * SWEEP;

/** What one division is worth on a range. A centre-zero scale has `div` divisions in all, `div / 2` either side of the zero, and `fs` is the reading at the end of either arm. */
export const lcOfRange = (r) => r.fs / (r.centre ? r.div / 2 : r.div);
/** The label of a division on a scale (or null if it carries none): every tenth division from the left end, or from the centre for a centre-zero scale. */
export function markLabel(r, m, sparse = false) {                    // `sparse`: the small inner scale of a three-range meter, numbered at its ends and middle only
  const dev = r.centre ? m - r.div / 2 : m; if (sparse ? m !== 0 && m !== r.div && m !== r.div / 2 : dev % 10 !== 0) return null;
  const lc = lcOfRange(r) * (r.k ?? 1); const dp = lc >= 1 ? 0 : lc >= 0.1 ? 1 : 2;        // `k` turns the meter's amperes into the unit it is marked in (1000 for a milliammeter)
  return (Math.abs(dev) * lc).toFixed(dp);
}
