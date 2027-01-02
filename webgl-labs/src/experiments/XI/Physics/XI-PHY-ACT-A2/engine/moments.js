/** A metre rule on a knife edge with loads hung from it. Pure. Positions in cm from the zero end, masses in grams, θ + when the right end is down. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-A2', g: 9.81, stop: 7, known: [20, 50, 100],
  camera: { position: [0, 1.9, 3.75], fov: 38, target: [0, 0.72, 0], min: 1, max: 7 },
};
const DEG = Math.PI / 180;

export const drawHidden = (rnd) => ({
  ruleG: 112 + rnd() * 16, cg: 50 + (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.4),
  unknownG: 72 + rnd() * 6, loopG: 0.5 + rnd() * 0.3, sag: 0,
});
export const freshBench = () => ({ knife: 50, xu: 25, xk: 75, knownG: 50, hang: 'none', theta: 0, omega: 0, cgNoted: null, which: 'known' });

/** Net moment about the edge in g·cm, positive turning the right end down. */
export function moment(s, knife = s.knife) {
  const h = s.hidden; let t = h.ruleG * (h.cg - knife);
  if (s.hang === 'unknown' || s.hang === 'both') t += (h.unknownG + h.loopG) * (s.xu - knife);
  if (s.hang === 'known' || s.hang === 'both') t += (s.knownG + h.loopG) * (s.xk - knife);
  return t;
}
const inertia = (s) => (s.hidden.ruleG * (1e4 / 12 + (s.hidden.cg - s.knife) ** 2) + (s.hang === 'none' ? 0 : s.hidden.unknownG * (s.xu - s.knife) ** 2 + s.knownG * (s.xk - s.knife) ** 2)) / 1000 / 1e4;   // kg·m²

const FRICTION = 2.5;                                                                // g·cm the edge can hold: about 0.06 g at 40 cm
const DEPTH = 5;                                                                     // cm the centre of mass sits below the edge in its groove: it makes a level rule stable
/** The net moment including the restoring one when tilted, g·cm. */
const net = (s, th) => { const m = s.hidden.ruleG + (s.hang === 'none' ? 0 : (s.hang === 'both' ? s.hidden.unknownG + s.knownG : s.hang === 'unknown' ? s.hidden.unknownG : s.knownG)); return moment(s) * Math.cos(th) - m * DEPTH * Math.sin(th); };
export function advance(s, dt) {
  const th = s.theta; let w = s.omega; const T = net(s, th);
  if (Math.abs(T) <= FRICTION && Math.abs(w) < 0.02) return { theta: th, omega: 0 };
  const torque = (T / 1000 / 100) * CFG.g;                                             // N·m
  w += ((torque / inertia(s)) - 2.2 * w) * dt;
  let t = th + w * dt;
  const stop = CFG.stop * DEG;
  if (t > stop) { t = stop; w = -w * 0.15; } else if (t < -stop) { t = -stop; w = -w * 0.15; }
  return { theta: t, omega: w };
}

export const level = (s) => Math.abs(s.theta) < 0.8 * DEG && Math.abs(s.omega) < 0.03;
/** What the student sees at the ends: how far the right end is below level, mm. */
export const endDrop = (s) => Math.sin(s.theta) * 500;
export const lensOf = (s) => { const v = s.which === 'knife' ? s.knife : s.which === 'unknown' ? s.xu : s.xk; return v + parallaxOf(s.eye, 0.25); };
export const readLoop = (x, eye) => Math.round((x + parallaxOf(eye, 0.25)) * 10) / 10;

export function readRow(s) {
  if (s.hang !== 'both') return { refuse: ['hang', 'Both bodies must hang from the rule', 'Hang the unknown and a known mass, one each side of the knife edge.'] };
  const xu = readLoop(s.xu, s.eye); const xk = readLoop(s.xk, s.eye); const ref = s.cgNoted ?? 50; const knife = ref;
  const d1 = Math.abs(ref - xu); const d2 = Math.abs(xk - knife);
  if ((xu - ref) * (xk - ref) >= 0) return { refuse: ['side', 'The two loops are on the same side of the centre of gravity', 'Their moments then add: put one each side.'] };
  if (d1 < 1) return { refuse: ['near', 'The unknown hangs at the balance point', 'It has no moment there. Move it out along the rule.'] };
  return {
    row: {
      n: s.rows.length + 1, knownG: s.knownG, xu, xk, d1: +d1.toFixed(1), d2: +d2.toFixed(1), momentU: +(d1).toFixed(1), mass: +((s.knownG * d2) / d1).toFixed(2), level: level(s) ? 'level' : 'tilted',
      truth: { noted: s.cgNoted !== null, atCg: s.cgNoted !== null && Math.abs(s.knife - s.cgNoted) < 0.15, knife: s.knife, eye: s.eye, level: level(s) },
    },
  };
}

export function analyse(rows) {
  const good = rows.filter((r) => r.truth.level);
  const masses = good.map((r) => r.mass);
  const mean = masses.length ? masses.reduce((p, x) => p + x, 0) / masses.length : NaN;
  const sd = masses.length > 1 ? Math.sqrt(masses.reduce((p, x) => p + (x - mean) ** 2, 0) / (masses.length - 1)) : NaN;
  const flags = [];
  const tilted = rows.filter((r) => !r.truth.level);
  if (tilted.length) flags.push(`Row ${tilted.map((r) => r.n).join(', ')}: the rule was not level — the moments did not balance, so left out.`);
  if (good.some((r) => !r.truth.noted)) flags.push('The balance point of the bare rule was never noted: 50 cm was taken for its centre of gravity.');
  else if (good.some((r) => !r.truth.atCg)) flags.push('The knife edge was not at the centre of gravity: the weight of the rule itself had a moment.');
  if (good.length && good.length < 3) flags.push('Take at least three balances, moving the unknown and changing the known mass.');
  if (good.length >= 2 && new Set(good.map((r) => r.knownG)).size < 2) flags.push('Only one known mass: a second one checks that the result does not depend on it.');
  if (good.some((r) => r.truth.eye !== 'centre')) flags.push('The positions were read from one side: parallax moves them by a few millimetres.');
  const series = good.length ? [{ name: 'd₂ against d₁', points: good.map((r) => [r.d1, r.d2]) }] : [];
  return { n: good.length, mean, sd, flags, series };
}
