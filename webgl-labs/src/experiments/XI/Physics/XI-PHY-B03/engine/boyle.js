/** A J-tube of mercury trapping a fixed mass of air. Pure. Lengths in cm on the metre scales, pressures in cm of mercury. */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-B03', top: 85, area: 1.0, min: 30, max: 100, tau: 18, slow: 7,
  camera: { position: [0, 1.25, 4.6], fov: 40, target: [0, 1.0, 0], min: 1, max: 8 },
};

export const drawHidden = (rnd) => ({ H: 75 + rnd() * 1.4, K: 1125 + rnd() * 40, room: 25 + rnd() * 4 });
export const freshBench = () => ({ limb: 70, aim: 70, move: 'slowly', warmth: 1, baro: null });

/** Height difference h = open − closed (cm) for a reservoir height `limb`, with the gas at `warmth` × room temperature: (H + h)(top − limb + h/2)·A = K·warmth. */
export function difference(s, limb = s.limb, warmth = s.warmth) {
  const a = CFG.top - limb; const H = s.hidden.H; const K = (s.hidden.K * warmth) / CFG.area;
  const b = a + H / 2;
  return -b + Math.sqrt(b * b - 2 * (H * a - K));
}
export const levels = (s) => { const h = difference(s); return { closed: s.limb - h / 2, open: s.limb + h / 2, h }; };
export const column = (s) => CFG.top - levels(s).closed;

export function advance(s, dt) {
  /* The open limb travels to where it was sent; the gas warms as it is squeezed (adiabatically, if hurried) and drifts back to room temperature. */
  const speed = s.move === 'quickly' ? 60 : CFG.slow;
  const dx = Math.max(-speed * dt, Math.min(speed * dt, s.aim - s.limb));
  const limb = s.limb + dx;
  const before = CFG.top - (s.limb - difference(s, s.limb) / 2); const after = CFG.top - (limb - difference(s, limb) / 2);
  const share = s.move === 'quickly' ? 1 : 0.06;
  let warmth = s.warmth * (before / after) ** (0.4 * share);
  warmth += (1 - warmth) * Math.min(1, dt / CFG.tau);
  return { limb, warmth };
}
export const moving = (s) => Math.abs(s.aim - s.limb) > 0.01;
/** What the student reads off the scales. */
export const readClosed = (s) => levels(s).closed + parallaxOf(s.eye, 0.15);
export const readOpen = (s) => levels(s).open + parallaxOf(s.eye, 0.15);
export const barometer = (s) => s.hidden.H + parallaxOf(s.eye, 0.1);

export function readRow(s, { g }) {
  if (moving(s)) return { refuse: ['moving', 'The open limb is still moving', 'Wait until it stops.'] };
  const closed = Math.round((readClosed(s) + g() * 0.03) * 10) / 10; const open = Math.round((readOpen(s) + g() * 0.03) * 10) / 10;
  const H = s.baro ?? 76; const h = +(open - closed).toFixed(1); const P = +(H + h).toFixed(1); const L = +(CFG.top - closed).toFixed(1); const V = +(L * CFG.area).toFixed(1);
  return {
    row: {
      n: s.rows.length + 1, h, P, L, V, inv: +(1 / V).toFixed(4), PV: Math.round(P * V),
      truth: { warm: Math.abs(s.warmth - 1), baro: s.baro !== null, eye: s.eye },
    },
  };
}

export function analyse(rows) {
  const n = rows.length; const mean = n ? rows.reduce((a, r) => a + r.PV, 0) / n : NaN;
  const spread = n > 1 ? ((Math.max(...rows.map((r) => r.PV)) - Math.min(...rows.map((r) => r.PV))) / mean) * 100 : NaN;
  const slope = n ? rows.reduce((a, r) => a + r.inv * r.P, 0) / rows.reduce((a, r) => a + r.inv * r.inv, 0) : NaN;
  const flags = [];
  if (n && n < 6) flags.push('Take at least six readings, both above and below atmospheric pressure.');
  if (n >= 4 && !(rows.some((r) => r.h > 8) && rows.some((r) => r.h < -8))) flags.push('Spread the readings: some with the open limb well above the closed one, some well below.');
  if (rows.some((r) => !r.truth.baro)) flags.push('The barometer was not read: 76 cm was assumed, and every pressure carries that error.');
  if (rows.some((r) => r.truth.warm > 0.006)) flags.push('A reading was taken before the gas came back to room temperature: squeezing or stretching it quickly changes its temperature.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('The mercury was read from above or below: the parallax shifts both levels.');
  const xmax = n ? Math.max(...rows.map((r) => r.inv)) : 0;
  const series = n ? [{ name: 'P against 1/V', points: rows.map((r) => [r.inv, r.P]), line: [[0, 0], [xmax, slope * xmax]] }] : [];
  return { n, mean, spread, slope, flags, series };
}
