/**
 * The physics of the LDR bench and what a notebook of readings on it comes to. Pure.
 *
 * Light: a lamp of luminous intensity I (lux·m²) at a separation s from the cell gives E = I·f·(1+m)^3.4 / s², where f is the glow of the filament (it takes a moment
 * to come up), m the drift of the mains voltage (a filament's light goes as V^3.4), and s the true distance from the FILAMENT to the cell's FACE. The room adds a constant.
 * Cell: a CdS cell conducts as G = (E/10 lux)^γ / R10 + 1/R_dark. It answers with a fast lag and a slow tail (both slower when it goes darker), and its resistance
 * falls a few tenths of a per cent per kelvin as the lamp warms it.
 */
import { RANGES } from '../../../../../shared/dmm/meter.js';

export const CELLS = {
  gl5528: { label: 'GL5528', full: 'GL5528 (CdS, 5 mm)', R10: [15e3, 21e3], gamma: [0.70, 0.74], dark: 1.0e6, face: [0.2, 0.5] },
  gl5537: { label: 'GL5537', full: 'GL5537 (CdS, 5 mm)', R10: [26e3, 36e3], gamma: [0.73, 0.77], dark: 2.0e6, face: [0.2, 0.5] },
  orp12: { label: 'ORP12', full: 'ORP12 (CdS, 12 mm)', R10: [18e3, 26e3], gamma: [0.78, 0.82], dark: 1.0e7, face: [0.4, 0.8] },
};
/** I: luminous intensity in lux·m² (candela); radius: the glass bulb's radius in cm, the distance from the pointer at its front to the middle of it. */
export const BULBS = {
  lamp15: { label: '15 W', full: '15 W pygmy lamp', I: [10, 13], radius: 1.7, watts: 15 },
  lamp40: { label: '40 W', full: '40 W pear lamp', I: [34, 42], radius: 3.0, watts: 40 },
  lamp90: { label: '90 W', full: '90 W pear lamp', I: [92, 112], radius: 4.2, watts: 90 },
};
export const ROOMS = {
  lit: { label: 'lights on', full: 'Room lights on', lux: [110, 190] },
  dim: { label: 'curtains part-drawn', full: 'Lights off, curtains part drawn', lux: [3, 7] },
  dark: { label: 'blacked out', full: 'Blacked out: curtains drawn, cloth over the rail', lux: [0.15, 0.55] },
};
export const REFS = { front: 'front of the bulb', centre: 'centre of the bulb' };

export const MAINS = { sigma: 0.012, tau: 14, exponent: 3.4 };       // rms drift of the supply, its memory in s, and the filament's V^3.4
/** The cell's conductance is two parts: a fast one (94 %) and a slow one (6 %) that is quick to build and slow to let go, so a cell that has been in bright light and is put in the dark creeps for many seconds. */
export const KINETICS = { share: 0.06, tau1: { dark: 1.4, bright: 0.5 }, tau2: { dark: 7, bright: 0.8 } };
export const THERMAL = { k: 0.00315, tau: 70, alpha: 0.003 };       // K·m²/W at 1 m, s, and the fall of R per K
export const FILAMENT = { tauOn: 0.12, tauOff: 0.25 };
export const SLIDE = 0.45;                                          // m/s: how fast the carriage is pushed
export const PARALLAX = 0.15;                                       // cm: the pointer is a couple of mm above the rule

export const DISTANCE = { min: 5, max: 130, step: 0.5 };            // cm, what the carriage can be set to

const between = (rnd, [a, b]) => a + (b - a) * rnd();

/** Draw the bench: each cell's constants, each bulb's intensity and how far behind its middle the filament sits, the room light, and the offsets. */
export function drawBench(rnd, g) {
  const cells = {}; for (const [k, c] of Object.entries(CELLS)) cells[k] = { R10: between(rnd, c.R10), gamma: between(rnd, c.gamma), dark: c.dark * (0.7 + 0.6 * rnd()), face: between(rnd, c.face) };
  const bulbs = {}; for (const [k, b] of Object.entries(BULBS)) bulbs[k] = { I: between(rnd, b.I), eps: 0.35 * g() };
  const rooms = {}; for (const [k, r] of Object.entries(ROOMS)) rooms[k] = between(rnd, r.lux);
  return { cells, bulbs, rooms };
}

/** The true distance from the filament to the face of the cell, m, at carriage position `pos` (m, the front of the bulb from the front of the holder). */
export const separation = (h, s) => s.pos + (BULBS[s.bulb].radius + h.bulbs[s.bulb].eps + h.cells[s.cell].face) / 100;
/** What a pointer reading is short of that separation, cm: the offset the student's own choice of mark leaves in d. */
export const offsetOf = (h, cell, bulb, ref) => (ref === 'centre' ? 0 : BULBS[bulb].radius) + h.bulbs[bulb].eps + h.cells[cell].face;

export const lampLux = (h, s) => (s.fil * h.bulbs[s.bulb].I * (1 + s.mains) ** MAINS.exponent) / separation(h, s) ** 2;
export const ambientLux = (h, s) => h.rooms[s.room];
export const resistanceAt = (c, E) => 1 / ((E / 10) ** c.gamma / c.R10 + 1 / c.dark);
/** The resistance the light on the cell now would settle to, at the cell's own temperature. */
export const cellTarget = (h, s) => resistanceAt(h.cells[s.cell], lampLux(h, s) + ambientLux(h, s));
/** The ideal resistance with the lamp at a true separation of dM metres, at full glow and steady mains. */
export const idealR = (h, cell, bulb, room, dM) => resistanceAt(h.cells[cell], h.bulbs[bulb].I / (dM * dM) + h.rooms[room]);

/** The cell with the lamp off and the lamp the bench is built with: where it starts. */
export const restingState = (h, s) => { const R = cellTarget(h, { ...s, fil: 0, mains: 0 }); return { G1: (1 - KINETICS.share) / R, G2: KINETICS.share / R, Rcell: R, T: 0 }; };

/** One step of the bench: the carriage slides, the filament glows, the mains wander, the cell answers the light and the lamp warms it. */
export function stepBench(s, dt, api) {
  const h = s.hidden; const lampOn = s.lamp === 'on';
  const dx = s.aim - s.pos; const pos = s.pos + Math.sign(dx) * Math.min(Math.abs(dx), SLIDE * dt);
  const fil = s.fil + ((lampOn ? 1 : 0) - s.fil) * (1 - Math.exp(-dt / (lampOn ? FILAMENT.tauOn : FILAMENT.tauOff)));
  const a = Math.exp(-dt / MAINS.tau); const mains = s.mains * a + MAINS.sigma * Math.sqrt(1 - a * a) * api.g();
  const n = { ...s, pos, fil, mains };
  const Gt = 1 / cellTarget(h, n); const t1 = (1 - KINETICS.share) * Gt; const t2 = KINETICS.share * Gt;
  const G1 = s.G1 + (t1 - s.G1) * (1 - Math.exp(-dt / (t1 < s.G1 ? KINETICS.tau1.dark : KINETICS.tau1.bright)));
  const G2 = s.G2 + (t2 - s.G2) * (1 - Math.exp(-dt / (t2 < s.G2 ? KINETICS.tau2.dark : KINETICS.tau2.bright)));
  const d = separation(h, n); const Tss = lampOn ? (THERMAL.k * BULBS[s.bulb].watts * fil) / (d * d) : 0;
  const T = s.T + (Tss - s.T) * (1 - Math.exp(-dt / THERMAL.tau));
  const Rcell = (1 - THERMAL.alpha * T) / (G1 + G2);
  return { pos, fil, mains, G1, G2, T, Rcell };
}

/** What the lens shows: the rule at the pointer the student reads, cm. */
export const pointerAt = (s) => s.pos * 100 + (s.ref === 'centre' ? BULBS[s.bulb].radius : 0);

/** A reading as a point of the graph: log d against log R. */
const logs = (r) => [Math.log10(r.d), Math.log10(r.R)];

export function fitLine(pts) {
  const n = pts.length; if (n < 2) return null;
  const mx = pts.reduce((a, p) => a + p[0], 0) / n; const my = pts.reduce((a, p) => a + p[1], 0) / n;
  let sxx = 0; let sxy = 0; let syy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; sxy += (x - mx) * (y - my); syy += (y - my) ** 2; }
  if (sxx < 1e-12) return null;
  const slope = sxy / sxx; const sse = Math.max(0, syy - slope * sxy);
  return { n, slope, icpt: my - slope * mx, sse, se: n > 2 ? Math.sqrt(sse / (n - 2) / sxx) : null, r2: syy > 0 ? 1 - sse / syy : 1, mx };
}

/** Allow a constant offset x0 (cm) between the marks and the true separation: the x0 that straightens the line best, and the band of x0 that fits as well (an F-test at 95 %). */
export function profileOffset(rows) {
  const n = rows.length; if (n < 6 || Math.max(...rows.map((r) => r.d)) / Math.min(...rows.map((r) => r.d)) < 3) return null;
  const grid = [];
  for (let k = 0; k <= 100; k += 1) { const x0 = k / 10; const f = fitLine(rows.map((r) => [Math.log10(r.d + x0), Math.log10(r.R)])); if (f) grid.push({ x0, sse: f.sse, gamma: f.slope / 2 }); }
  const best = grid.reduce((a, b) => (b.sse < a.sse ? b : a)); const lim = best.sse * (1 + 3.84 / (n - 3)) + 1e-12;
  const inside = grid.filter((g) => g.sse <= lim);
  return { x0: best.x0, lo: Math.min(...inside.map((g) => g.x0)), hi: Math.max(...inside.map((g) => g.x0)), gamma: best.gamma };
}

/** Judge one reading against what the bench really was at that moment. */
export function judgeRow(s, row) {
  const h = s.hidden; const issues = [];
  const Rt = cellTarget(h, s); const Rph = 1 / (s.G1 + s.G2);
  const lag = Math.abs(Rph - Rt) / Rt; const heat = THERMAL.alpha * s.T;
  const Eamb = ambientLux(h, s); const Elamp = lampLux(h, s); const share = Eamb / (Eamb + Elamp);
  const r = RANGES.ohm[row.range]; const lower = RANGES.ohm.slice(0, row.range);
  const coarse = r.lc / row.R > 0.015 && lower.some((q) => row.R <= q.max * q.lc);
  if (lag > 0.03) issues.push(`the cell had not settled: it was still ${(lag * 100).toFixed(1)} % from the resistance its light gives it`);
  if (heat > 0.02) issues.push(`the cell had been warmed ${s.T.toFixed(1)} K by the lamp, which lowers R by ${(heat * 100).toFixed(1)} %`);
  if (coarse) issues.push('the range was far above the value and most of the digits were lost');
  if (share > 0.05) issues.push(`room light supplied ${(share * 100).toFixed(0)} % of the light on the cell`);
  return { dTrue: separation(h, s) * 100, lag, heat, share, coarse, issues, clean: issues.length === 0 };
}

const distinct = (xs) => new Set(xs.map((x) => x.toFixed(2))).size;
const groupKey = (r) => `${r.cell}|${r.bulb}|${r.room}|${r.ref}`;

export function analyse(rows, s) {
  if (!rows.length) return null;
  const groups = new Map(); for (const r of rows) { const k = groupKey(r); groups.set(k, [...(groups.get(k) ?? []), r]); }
  const rs = [...groups.values()].sort((a, b) => b.length - a.length)[0]; const flags = [];
  const key = rs[0]; const ds = rs.map((r) => r.d);
  const base = { n: rows.length, used: rs.length, cell: key.cell, bulb: key.bulb, room: key.room, ref: key.ref, dmin: Math.min(...ds), dmax: Math.max(...ds), flags, series: [] };
  base.factor = base.dmax / base.dmin;
  if (groups.size > 1) flags.push(`The notebook mixes ${groups.size} different set-ups (cell, lamp, room light or mark read). Only the largest, ${rs.length} reading${rs.length === 1 ? '' : 's'}, is used.`);
  const f = distinct(ds) >= 3 ? fitLine(rs.map(logs)) : null;
  if (!f) { flags.push(rs.length < 3 ? `Only ${rs.length} reading${rs.length === 1 ? '' : 's'}: a line needs at least four, at different distances.` : 'The readings are at too few different distances for a line.'); return base; }
  const gamma = f.slope / 2;
  const off = profileOffset(rs);
  const x = rs.map((r) => Math.log10(r.d)); const x0 = Math.min(...x); const x1 = Math.max(...x);
  const pts = rs.map(logs);
  const clean = rs.filter((r) => r.truth.clean).length; const truthAt = rs.reduce((a, r) => (r.d > a.d ? r : a), rs[0]);
  const out = { ...base, slope: f.slope, slopeSE: f.se, gamma, gammaSE: f.se === null ? null : f.se / 2, r2: f.r2, offset: off, clean, shareFar: truthAt.truth.share, series: [{ name: 'readings', points: pts, line: [[x0, f.icpt + f.slope * x0], [x1, f.icpt + f.slope * x1]] }], flags };
  if (rs.length < 5) flags.push(`${rs.length} readings: take at least five, spread over the range.`);
  if (out.factor < 3) flags.push(`The furthest distance is only ×${out.factor.toFixed(1)} the nearest: a power law needs at least a factor of three to show its slope.`);
  if (out.shareFar > 0.05) flags.push(`Room light supplied ${(out.shareFar * 100).toFixed(0)} % of the light on the cell at your furthest distance. A constant light flattens the far end of the graph and lowers γ: black the room out, and read the cell with the lamp off to see what the room does alone.`);
  const lag = rs.filter((r) => r.truth.lag > 0.03); if (lag.length) flags.push(`Reading ${lag.map((r) => r.n).join(', ')}: the cell had not settled (it lags the light, and the tail is slow when it goes darker). Wait until the display stops creeping.`);
  const hot = rs.filter((r) => r.truth.heat > 0.02); if (hot.length) flags.push(`Reading ${hot.map((r) => r.n).join(', ')}: the lamp had warmed the cell enough to lower its resistance by more than 2 %. Switch it off between readings or work from far to near.`);
  const crs = rs.filter((r) => r.truth.coarse); if (crs.length) flags.push(`Reading ${crs.map((r) => r.n).join(', ')}: the range was far above the value and most of the digits were lost.`);
  if (key.ref === 'front' && out.dmin < 25) flags.push('The distances were read at the front of the bulb, but the light comes from the filament, a bulb-radius behind it: at short range that is a large part of d and it bends the line. Read the mark at the centre of the bulb.');
  return out;
}
