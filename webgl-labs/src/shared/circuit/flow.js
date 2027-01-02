/**
 * flow.js — how the moving dots on a lead stand for the current the solver found in it. Pure.
 *
 * Direction is that of conventional current. Speed grows with the logarithm of the current, so that a galvanometer's
 * microamperes still creep while two amperes run: four decades and more have to be seen on one bench.
 */
export const NONE_A = 2e-6;               // below this nothing is drawn: a balanced bridge's galvanometer leads stand empty
const I0 = 1e-4;

/** Scene units a second, signed: positive is from the lead's end `a` to its end `b`. */
export function flowSpeed(amps) {
  const m = Math.abs(amps);
  return m < NONE_A ? 0 : Math.sign(amps) * Math.min(0.55, 0.09 * Math.log10(1 + m / I0) + 0.01);
}

/** How big the dots are (1 is full size): a voltmeter's trickle is drawn fine, the main current bold. */
export const dotSize = (amps) => Math.min(1.1, 0.45 + 0.22 * Math.log10(1 + Math.abs(amps) / I0));

/** Where each of `n` dots sits along a lead (0 to 1), `travelled` scene units on, on a lead `length` units long. */
export function dotsAt(n, travelled, length) {
  const shift = (((travelled / length) % 1) + 1) % 1;
  return Array.from({ length: n }, (_, k) => (k / n + shift) % 1);
}

/**
 * What a lead is carrying: `dc` amperes a → b, and `ac` the rms of the alternating part (0 without an alternating supply).
 * An alternating current goes back and forth; 50 Hz cannot be seen, so the dots swing once in two seconds.
 */
export function leadCurrent(sol, leadId) {
  const key = `lead${leadId}`;
  const ac = sol?.ac ? Math.hypot(sol.ac.cur[key] ?? 0, sol.ac.cim[key] ?? 0) : 0;
  return { dc: sol?.ok ? (sol.cur[key] ?? 0) : 0, ac };
}
