/** Gravesand's board. Pure. Lengths in metres on the board (x right, y up), forces in gram-weight. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-A06', halfSpan: 0.3, pulleyY: 0.5, restY: 0.1, steps: Array.from({ length: 21 }, (_, i) => 50 + i * 10),
  camera: { position: [0, 1.15, 3.1], fov: 38, target: [0, 0.8, 0], min: 1, max: 7 },
};
const DEG = Math.PI / 180;
const FRICTION = 0.018;                                                                  // fraction of a tension the pulley can hold back

export const drawHidden = (rnd) => ({ W: 140 + rnd() * 26, mirrorNoise: 0.25, roughNoise: 1.6, seed: rnd() });
export const freshBench = () => ({ P: 100, Q: 100, mirror: 'on', epsP: 0.012, epsQ: -0.009, kx: 0, ky: CFG.restY, marks: null, balance: null });

/** Angles of the two threads from the vertical for tensions TP, TQ and the weight W: null when no knot can rest (the triangle will not close or it would sit above a pulley). */
export function solveKnot(TP, TQ, W) {
  const ca = (W * W + TP * TP - TQ * TQ) / (2 * W * TP); const cb = (W * W + TQ * TQ - TP * TP) / (2 * W * TQ);
  if (!(ca > 0.01 && ca < 0.99999 && cb > 0.01 && cb < 0.99999)) return null;
  const a = Math.acos(ca); const b = Math.acos(cb);
  const drop = (2 * CFG.halfSpan) / (Math.tan(a) + Math.tan(b));
  return { alpha: a / DEG, beta: b / DEG, x: drop * Math.tan(a) - CFG.halfSpan, y: CFG.pulleyY - drop };
}
export const target = (s) => {
  const t = solveKnot(s.P * (1 + s.epsP), s.Q * (1 + s.epsQ), s.hidden.W);
  if (t) return { x: t.x, y: Math.max(-0.12, t.y), t };
  const heavy = s.P + s.Q <= s.hidden.W ? { x: 0, y: -0.12 } : s.P > s.Q ? { x: -CFG.halfSpan + 0.03, y: CFG.pulleyY - 0.04 } : { x: CFG.halfSpan - 0.03, y: CFG.pulleyY - 0.04 };
  return { ...heavy, t: null };
};
export const advance = (s, dt) => {
  const g = target(s); const k = Math.min(1, dt / 0.18);
  return { kx: s.kx + (g.x - s.kx) * k, ky: s.ky + (g.y - s.ky) * k };
};
export const settled = (s) => { const g = target(s); return Math.hypot(g.x - s.kx, g.y - s.ky) < 0.0015; };
export const status = (s) => { const g = target(s); if (g.t) return 'balanced'; return s.P + s.Q <= s.hidden.W ? 'dragged-down' : 'to-pulley'; };

/** The angles of the threads as they stand at the knot now (deg from the vertical). */
export const threadAngles = (s) => ({
  alpha: Math.atan2(s.kx + CFG.halfSpan, CFG.pulleyY - s.ky) / DEG,
  beta: Math.atan2(CFG.halfSpan - s.kx, CFG.pulleyY - s.ky) / DEG,
});
export const resultantOf = (P, Q, thetaDeg) => Math.sqrt(P * P + Q * Q + 2 * P * Q * Math.cos(thetaDeg * DEG));
/** The direction of the resultant from the vertical, from the two marked angles (deg, + towards Q). */
export const lean = (P, Q, alpha, beta) => Math.atan2(Q * Math.sin(beta * DEG) - P * Math.sin(alpha * DEG), P * Math.cos(alpha * DEG) + Q * Math.cos(beta * DEG)) / DEG;
export const protractor = (s) => (s.marks ? s.marks.alpha + s.marks.beta + parallaxOf(s.eye, 0.8) : 0);

export function readRow(s) {
  if (status(s) !== 'balanced') return { refuse: ['no-balance', 'The knot is not at rest in the field', 'Change P or Q until the knot rests clear of the pulleys, above the table.'] };
  if (!s.marks) return { refuse: ['unmarked', 'Mark the threads first', 'Mark their directions on the paper, then measure the angle between the marks.'] };
  const theta = Math.round(protractor(s) * 2) / 2;
  const R = resultantOf(s.P, s.Q, theta);
  return {
    row: {
      n: s.rows.length + 1, P: s.P, Q: s.Q, theta, R: +R.toFixed(1), lean: +lean(s.P, s.Q, s.marks.alpha, s.marks.beta).toFixed(1), tapped: s.marks.tapped ? 'yes' : 'no', mirror: s.marks.mirror ? 'yes' : 'no',
      truth: { eye: s.eye, balance: s.balance, theta: s.marks.alpha + s.marks.beta },
    },
  };
}

export function analyse(rows, state) {
  const R = rows.map((r) => r.R); const mean = R.length ? R.reduce((p, x) => p + x, 0) / R.length : NaN;
  const sd = R.length > 1 ? Math.sqrt(R.reduce((p, x) => p + (x - mean) ** 2, 0) / (R.length - 1)) : NaN;
  const balance = state?.balance ?? null;
  const flags = [];
  if (rows.some((r) => r.tapped === 'no')) flags.push('Board not tapped before marking: pulley friction can hold the knot off its true place.');
  if (rows.some((r) => r.mirror === 'no')) flags.push('No mirror strip: without it the eye cannot be held square to the thread, and parallax bends the marks.');
  if (rows.length && rows.length < 3) flags.push('Use at least three different pairs of P and Q.');
  if (rows.length >= 2 && new Set(rows.map((r) => `${r.P},${r.Q}`)).size < 2) flags.push('Every reading is the same pair: nothing independent has been checked.');
  if (rows.some((r) => r.theta < 30 || r.theta > 150)) flags.push('An angle near 0° or 180° makes the resultant very sensitive to a small error in θ.');
  if (rows.some((r) => Math.abs(r.lean) > 3)) flags.push('The diagonal does not point straight up: the threads were marked badly, or the knot was not free.');
  if (rows.length && balance === null) flags.push('The body was never put on a spring balance, so there is nothing to compare with.');
  const series = rows.length ? [{ name: 'R against θ', points: rows.map((r) => [r.theta, r.R]) }] : [];
  return { n: rows.length, mean, sd, balance, flags, series };
}
