/**
 * XII-PHY-A01 — what is on the bench, and what a student's notebook comes to. Pure.
 *
 * The bench is the circuit kit's (shared/circuit): an eliminator, a plug key, a rheostat, an ammeter, a voltmeter and a wire on a board. Here are the parts' numbers, the
 * wires, the screw gauge with its zero error, and the board's scale; and `analyse`, which turns what the student wrote down — and only that — into R, D, L and ρ.
 */
import { SCREWS, screwDisplay, restGap } from '../../../../../shared/measure/instruments.js';
import { EYES, PARALLAX_DIV } from '../../../../../shared/circuit/meters.js';
import { linearFit } from '../../../../../shared/numerics.js';

export const CFG = {
  code: 'XII-PHY-A01',
  title: 'Resistivity of a wire',
  subtitle: 'Wire the circuit, read the meters, measure D with the screw gauge and L against the scale',
  camera: { position: [0.2, 4.9, 5.7], fov: 42, target: [0, 0, 0.15], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

/* ── The board: a metre of scale in 1.5 scene units, the clamps 1.42 units apart ──────────────────────────── */
export const UNITS_PER_M = 1.5;
export const CLAMP_HALF = 0.71;
export const L_TRUE = (2 * CLAMP_HALF) / UNITS_PER_M;                                     // m: 0.947368…
export const CLAMP_MM = { A: (0.5 - CLAMP_HALF / UNITS_PER_M) * 1000, B: (0.5 + CLAMP_HALF / UNITS_PER_M) * 1000 };

/* ── The wires ─────────────────────────────────────────────────────────────────────────────────────── */
const drift = (k) => [[0.004, -0.003, 0.002, -0.003], [-0.002, 0.004, -0.004, 0.002], [0.003, 0.001, -0.002, -0.002]][k];
export const WIRES = {
  constantan: { label: 'Constantan', swg: 30, rho: 4.9e-7, alpha: 1e-5, d: 0.315e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8900, cp: 390, colour: '#c58a5a', drift: drift(0), ovality: 0.004, theta0: 20 },
  nichrome: { label: 'Nichrome', swg: 28, rho: 1.1e-6, alpha: 1.7e-4, d: 0.376e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8400, cp: 450, colour: '#9aa3ad', drift: drift(1), ovality: 0.005, theta0: 70 },
  manganin: { label: 'Manganin', swg: 32, rho: 4.4e-7, alpha: 1e-5, d: 0.274e-3, L: L_TRUE, h: 15, eps: 0.3, rhoM: 8400, cp: 410, colour: '#b08968', drift: drift(2), ovality: 0.003, theta0: 130 },
};
export const WIRE_IDS = Object.keys(WIRES);

/** The parts, where they stand on the bench (x, z in scene units) and what each is. */
export const DEFS = [
  { id: 'bat', kind: 'eliminator', name: 'Battery eliminator', at: [-1.5, -1.1], volts: [3, 6, 9], r: 0.8, fuse: 2 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [-0.4, -0.8], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [1.05, -1.1], R: 30, rating: 1.5, x0: 1, contact: 0.05 },
  { id: 'am', kind: 'ammeter', name: 'Ammeter', at: [-1.55, 0.95], ranges: [{ fs: 0.5, div: 50, r: 1.0 }, { fs: 2, div: 40, r: 0.3 }] },
  { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [-0.8, 0.95], rPerV: 2000, ranges: [{ fs: 3, div: 30 }, { fs: 15, div: 30 }] },
  { id: 'w', kind: 'specimen', name: 'Wire on the board', at: [0.95, 0.85], wires: WIRES, span: 2 * CLAMP_HALF, upm: UNITS_PER_M },
];
export const AM = DEFS[3]; export const VM = DEFS[4];
export const lcOf = (def, range) => def.ranges[range].fs / def.ranges[range].div;

/** The wire on the board feels: what a finger on it would say. */
export const feel = (T) => (T < 30 ? 'cool' : T < 42 ? 'faintly warm' : T < 65 ? 'warm' : T < 100 ? 'hot' : 'too hot to hold');

/* ── The screw gauge ──────────────────────────────────────────────────────────────────────────────── */
export const GAUGE = { ...SCREWS.sg50, zeroDiv: 4, backlash: 0.012, label: 'pitch 0.5 mm, 50 divisions (L.C. 0.01 mm)' };
export const GAUGE_ZERO_MM = GAUGE.zeroDiv * GAUGE.lc;
export const PLACES = [0, 1, 2, 3]; export const ANGLES = [0, 90];
const PARALLAX = (eye) => (EYES[eye] ?? 0) * PARALLAX_DIV;

/** The width of the wire at a place along it and a turn about it: the nominal, a drift along the length, an ovality round it. */
export function widthOf(w, place, angle) {
  return w.d * 1000 + (w.drift[place] ?? 0) + w.ovality * Math.cos((2 * (angle - w.theta0) * Math.PI) / 180);
}

/** What the gauge does and shows, from where the screw has been put. */
export function gaugeView(which, g, eye) {
  const w = WIRES[which]; const width = widthOf(w, g.place, g.angle);
  const compliance = 0.02 * (g.ratchet ? 0.03 : 1);
  const rest = g.inJaws ? restGap(g.opening, width, compliance) : { gap: Math.max(0, g.opening), gripped: g.opening <= 1e-6, loose: g.opening > 1e-6, closed: g.opening <= 1e-6 };
  const shift = (g.side * GAUGE.backlash) / 2;
  const disp = screwDisplay(GAUGE, rest.gap, GAUGE_ZERO_MM + shift, { parallax: PARALLAX(eye) });
  return { width, rest, disp, shift };
}

/* ── What the notebook comes to ─────────────────────────────────────────────────────────────────── */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => (a.length < 2 ? 0 : Math.sqrt(a.reduce((x, y) => x + (y - mean(a)) ** 2, 0) / (a.length - 1)));

export const EMPTY_ANALYSIS = { n: 0, pts: [], used: 0, left: 0, R: NaN, dR: NaN, byFit: false, slope: NaN, Rmean: NaN, intercept: NaN, Dmm: NaN, dD: NaN, nD: 0, zeroG: NaN, L: NaN, dL: NaN, rho: NaN, drho: NaN, rise: NaN, flags: [], series: [] };

/** R from the V–I readings, D from the gauge, L from the board, and ρ = R π D² / 4L — from the student's notebook alone. */
export function analyse(nb, which) {
  const flags = []; const zero = (meter, range) => {
    const z = nb.zeroRows.filter((r) => r.meter === meter && r.range === range);
    return z.length ? mean(z.map((r) => r.div)) : null;
  };
  const rows = nb.rows.filter((r) => r.wire === which);
  const pts = []; let left = 0; let missing = false;
  for (const r of rows) {
    if (!r.ok) { left += 1; continue; }
    const za = zero('am', r.rangeA); const zv = zero('vm', r.rangeV);
    if (za === null || zv === null) missing = true;
    const I = (r.ia - (za ?? 0)) * lcOf(AM, r.rangeA); const V = (r.vd - (zv ?? 0)) * lcOf(VM, r.rangeV);
    if (I > 0 && V > 0) pts.push([I, V]);
  }
  if (missing) flags.push('The zero error of a meter was not found for the range used: it is still in these readings.');
  if (nb.zeroRows.some((r) => r.current)) flags.push('A “zero” was read with current flowing: it is not the zero error.');
  if (left) flags.push(`${left} reading${left === 1 ? ' was' : 's were'} left out: a needle was against its stop or a meter was burnt.`);

  const spread = pts.length ? Math.max(...pts.map((p) => p[0])) / Math.min(...pts.map((p) => p[0])) : 1;
  const fit = pts.length >= 3 ? linearFit(pts) : null;
  const ratios = pts.map(([I, V]) => V / I);
  const Rmean = pts.length ? mean(ratios) : NaN;
  const byFit = Boolean(fit && fit.slope > 0 && spread > 1.3);
  const R = byFit ? fit.slope : Rmean;
  const dR = byFit ? fit.seSlope : (pts.length > 1 ? sd(ratios) / Math.sqrt(pts.length) : NaN);
  const rise = fit && pts.length >= 4 ? (() => { const f = linearFit(pts.map(([I, V]) => [I, V / I])); const span = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0])); return (f.slope * span) / Rmean; })() : NaN;
  const warm = rows.filter((r) => r.warm).length;
  if (warm) flags.push(`${warm} reading${warm === 1 ? ' was' : 's were'} taken with the wire warm or hot to the touch: its resistance had risen. Keep the plug out between readings.`);
  if (!warm && Number.isFinite(rise) && rise > 0.04) flags.push(`V/I rises by ${(rise * 100).toFixed(0)} % across your readings: the wire was warming. Keep the plug out between readings.`);
  if (pts.length && pts.length < 5) flags.push('Fewer than five readings: the line is badly determined.');

  const zg = nb.gaugeRows.filter((r) => r.kind === 'zero').map((r) => r.obs);
  const wg = nb.gaugeRows.filter((r) => r.kind === 'wire' && r.wire === which);
  const zeroG = zg.length ? mean(zg) : NaN;
  if (wg.length && !zg.length) flags.push('The zero error of the screw gauge was not found: it is in every diameter.');
  if (wg.some((r) => !r.ratchet)) flags.push('A diameter was read without the ratchet: the wire is squeezed a little.');
  if (wg.some((r) => !r.gripped)) flags.push('A diameter was read with the jaws not touching the wire.');
  if (wg.length && wg.length < 4) flags.push('Fewer than four diameters: the wire is not quite round or uniform, so take several, at different places and turned through a right angle.');
  const Dmm = wg.length ? mean(wg.map((r) => r.obs)) - (zg.length ? zeroG : 0) : NaN;
  const dD = wg.length ? Math.hypot(sd(wg.map((r) => r.obs)) / Math.sqrt(wg.length), GAUGE.lc / Math.sqrt(12)) : NaN;

  const A = nb.lengthRows.filter((r) => r.clamp === 'A').map((r) => r.mm); const B = nb.lengthRows.filter((r) => r.clamp === 'B').map((r) => r.mm);
  const L = A.length && B.length ? mean(B) - mean(A) : NaN;
  const dL = A.length && B.length ? Math.hypot(0.3, 0.3) : NaN;

  const rho = (R * Math.PI * (Dmm / 1000) ** 2) / (4 * (L / 1000));
  const drho = rho * Math.hypot(dR / R || 0, (2 * dD) / Dmm || 0, dL / L || 0);
  const Imax = pts.length ? Math.max(...pts.map((p) => p[0])) : 0;
  const series = pts.length ? [{ name: 'V against I', points: pts, line: fit && fit.n >= 3 ? [[0, fit.intercept], [Imax * 1.05, fit.intercept + fit.slope * Imax * 1.05]] : undefined }] : [];
  return { n: rows.length, pts, used: pts.length, left, R, dR, byFit, slope: fit ? fit.slope : NaN, Rmean, intercept: fit ? fit.intercept : NaN, Dmm, dD, nD: wg.length, zeroG, L, dL, rho, drho, rise, flags, series };
}
