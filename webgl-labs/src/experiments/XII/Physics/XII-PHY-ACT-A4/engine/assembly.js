/**
 * XII-PHY-ACT-A4 — what is on the bench, the diagram the student is given, and what a notebook of readings comes to. Pure.
 *
 * The bench is the circuit kit's (shared/circuit): a battery of two dry cells, a plug key, a rheostat, a two-range ammeter and voltmeter, and a resistor marked 22 Ω. The
 * circuit the diagram shows is  cell → key → rheostat (one end and the slider) → ammeter → resistor → cell, with the voltmeter across the resistor and nothing else.
 */
import { correctedPoints, ohmFit, lcOf } from '../../../../../shared/circuit/meterKit.js';

export const CFG = {
  code: 'XII-PHY-ACT-A4',
  title: 'Assembling a circuit from its diagram',
  subtitle: 'Wire it post to post, check it against the diagram, then read V and I and recover the load',
  camera: { position: [0.2, 4.9, 5.7], fov: 42, target: [0, 0, 0.15], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

/** Marked on the resistor's body, and the tolerance of its gold band. */
export const MARKED = 22; export const TOLERANCE = 0.05;
export const R_TRUE = 21.6;

export const DEFS = [
  { id: 'cell', kind: 'cell', name: 'Battery, two dry cells', at: [-1.5, -1.05], e: 3.0, r: 0.6, Q: 3000 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [-0.4, -0.85], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [1.05, -1.1], R: 30, rating: 1.5, x0: 1, contact: 0.05 },
  { id: 'am', kind: 'ammeter', name: 'Ammeter', at: [-1.5, 0.95], ranges: [{ fs: 0.2, div: 40, r: 1.2 }, { fs: 1, div: 50, r: 0.3 }] },
  { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [-0.65, 0.95], rPerV: 1000, ranges: [{ fs: 3, div: 30 }, { fs: 10, div: 50 }] },
  { id: 'load', kind: 'coil', name: 'Resistor, 22 Ω', at: [0.75, 0.9], R: R_TRUE },
];
export const AM = DEFS[3]; export const VM = DEFS[4];
export { lcOf };

/** The diagram, as the posts it joins; the rheostat is used from either end of its winding and the slider rod. */
export const DIAGRAM = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
export const ALIKE = [['rh.A', 'rh.B']];

/* ── What the notebook comes to ─────────────────────────────────────────────────────────────────── */
export const EMPTY_ANALYSIS = { n: 0, used: 0, left: 0, settings: 0, spread: 1, R: NaN, dR: NaN, Rmean: NaN, dRmean: NaN, intercept: NaN, byFit: false, vsMarked: NaN, flags: [], series: [] };

/** R from the V–I readings with each meter's zero taken off: the slope when the current was varied enough, else the mean of V/I. From the student's notebook alone. */
export function analyse(nb) {
  const { pts, flags, left } = correctedPoints(nb, { AM, VM });
  const f = ohmFit(pts);
  const used = pts.length;
  const settings = new Set(pts.map((p) => Math.round(p.row.slider * 20))).size;
  const small = pts.filter((p) => /under a fifth/.test(p.row.note)).length;
  if (used && used < 3) flags.push(`${used === 1 ? 'One reading' : `${used} readings`}: the sheet asks for at least three, at different settings of the slider.`);
  else if (used && settings < 3) flags.push(`The slider was at ${settings === 1 ? 'one place' : 'two places'} only: three different settings are needed to show that V/I does not change with the current.`);
  if (used >= 2 && f.spread < 1.2) flags.push(`The current hardly changed between your readings (${f.spread.toFixed(2)}×): the slider should change it a good deal — look at how the rheostat is wired.`);
  if (small) flags.push(`${small} reading${small === 1 ? '' : 's'} on less than a fifth of a scale: a needle that small is read to a large fraction of itself. Use the smaller range.`);
  const vsMarked = used ? f.R / MARKED - 1 : NaN;
  if (used >= 3 && Math.abs(vsMarked) > TOLERANCE) flags.push(`V/I comes to ${f.R.toFixed(1)} Ω, which is ${(Math.abs(vsMarked) * 100).toFixed(0)} % ${vsMarked > 0 ? 'above' : 'below'} the 22 Ω marked on the resistor (its band says ±5 %): a reading, a range or a connection is wrong.`);
  if ((nb.liveEdits ?? 0) > 0) flags.push(`${nb.liveEdits} lead${nb.liveEdits === 1 ? ' was' : 's were'} fixed or taken off with the plug in: a slip there is live. The sheet keeps the plug out while the circuit is made.`);
  const Imax = used ? Math.max(...pts.map((p) => p.I)) : 0;
  const series = used ? [{ name: 'V against I', points: pts.map((p) => [p.I, p.V]), line: f.fit && f.fit.n >= 3 ? [[0, f.fit.intercept], [Imax * 1.05, f.fit.intercept + f.fit.slope * Imax * 1.05]] : undefined }] : [];
  return { n: nb.rows.length, used, left, settings, spread: f.spread, R: f.R, dR: f.dR, Rmean: f.Rmean, dRmean: f.dRmean, intercept: f.intercept, byFit: f.byFit, vsMarked, flags, series };
}
