/**
 * XI-PHY-A08 — the notebook of "does the time period of a simple pendulum depend on the mass of the bob?". Pure: no React, no store. `analyseMass` is what the student's own rows come to:
 * for each bob, its mass from the balance, its diameter from the callipers, the length of the pendulum from the rule and that diameter, and the period from the watch and the count — the
 * periods compared with the error a stopwatch allows, the change of period with mass, and what in the rows themselves could make the bobs differ in some other way than their mass
 * (a hook that hangs the bob lower, a bob of another size, a stand that sags). What the bench really did is carried in each row under `hidden` and is read only after `reveal`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { ALL_BOBS, STANDS, derive } from '../../../../../shared/pendulum/physics.js';
import { mean, median, f, deg, radiusOf } from '../../../../../shared/pendulum/notebook.js';

export { radiusOf };

export const CFG = {
  code: 'XI-PHY-A08',
  title: 'Simple pendulum: does T depend on the mass of the bob?',
  subtitle: 'CBSE Class XI · Oscillations · one effective length, bobs of the same size and different mass: time twenty swings of each and compare the periods with the error of your stopwatch',
  camera: { position: [0.5, 1.5, 3.6], fov: 40, target: [0, 1.25, 0], min: 1.2, max: 8, polar: [0.45, 1.75] },
};
/** The bobs in the box: five of one size and one that is not. */
export const BOBS_ON_SHELF = ['alum28', 'steel28', 'brass28', 'lead28', 'shell28', 'pith'];
/** The sheet’s limit on how far the bob is drawn aside, degrees. */
export const AMP_LIMIT = 15;
/** The sheet’s reaction time, s: the error in T is this, divided by the number of swings timed. */
export const REACTION = 0.1;
/** The lengths of one session should agree to this (m); the diameters of bobs said to be the same size to this (mm). */
export const LEN_TOL = 0.003;
export const SIZE_TOL = 0.5;

export const EMPTY = {
  empty: true, table: [], rows: [], bobs: [], fit: null, Lref: NaN, range: NaN, u: NaN, verdict: null, flags: [], series: [], lines: [], truth: null, wild: [], distinct: 0,
};

/** What the student weighed for a bob: the mean of the readings they wrote down, and what was wrong with them. */
export function massOfBob(weighs, bob) {
  const w = weighs.filter((x) => x.bob === bob);
  if (!w.length) return { m: null, n: 0, tared: true, stable: true, loaded: false };
  return { m: mean(w.map((x) => x.obs)), n: w.length, tared: w.every((x) => x.tared), stable: w.every((x) => x.stable), loaded: w.some((x) => x.obs < 0.5) };
}

export function analyseMass({ rows, dias, zeros, weighs }, { revealed = false } = {}) {
  if (!rows.length) return { ...EMPTY, empty: dias.length === 0 && zeros.length === 0 && weighs.length === 0 };
  const per = rows.map((r) => {
    const rad = radiusOf(dias, zeros, r.bob); const w = massOfBob(weighs, r.bob);
    const L = r.ell + (rad.r ?? 0); const T = r.t / r.N; const theta = Math.asin(Math.min(1, r.pull / L));
    return { ...r, rad, w, m: w.m, L, T, theta, ang: deg(theta) };
  });
  const Lref = mean(per.map((r) => r.L));
  for (const r of per) r.T1 = r.T * Math.sqrt(Lref / r.L);                      // the period brought to the one length: T goes as √L
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const names = (a) => [...new Set(a.map((r) => r.bobLabel))].join(', ');

  const used = [...new Set(per.map((r) => r.bob))];
  const bobs = used.map((id) => {
    const rs = per.filter((r) => r.bob === id); const first = rs[0];
    return { id, label: first.bobLabel, m: first.m, d: first.rad.d, n: rs.length, T1: mean(rs.map((r) => r.T1)) };
  });
  const distinct = used.length;
  const Nbar = mean(per.map((r) => r.N)); const u = REACTION / Nbar;
  const T1s = per.map((r) => r.T1); const Tbar = mean(T1s);
  const bobT = bobs.map((b) => b.T1); const range = Math.max(...bobT) - Math.min(...bobT);     // the periods of the bobs (a bob timed twice is one period, the mean)

  /* Is there a trend of T with m? Only from the rows whose bob was weighed, and only if the masses are not all one. */
  const weighed = per.filter((r) => r.m !== null);
  const masses = [...new Set(weighed.map((r) => r.bob))];
  const fit = weighed.length >= 3 && masses.length >= 3 ? linearFit(weighed.map((r) => [r.m, r.T1])) : null;
  const trendSig = !!fit && Number.isFinite(fit.seSlope) && Math.abs(fit.slope) > 3 * fit.seSlope;
  let verdict = null;
  if (per.length >= 3 && distinct >= 3) verdict = trendSig || range > 2 * u ? 'depends' : 'independent';

  /* What the rows themselves show. */
  if (distinct < 4) add('few-masses', 'info', `${distinct} bob${distinct === 1 ? '' : 's'} so far: the sheet asks for at least four different masses.`);
  const mm = bobs.map((b) => b.m).filter((m) => m !== null);
  if (mm.length >= 3 && Math.max(...mm) / Math.min(...mm) < 2) add('narrow', 'warn', `Your bobs weigh from ${f(Math.min(...mm), 1)} to ${f(Math.max(...mm), 1)} g: if the masses are so alike, no effect of mass could show. Use bobs whose masses differ by a large factor.`);
  const Ls = per.map((r) => r.L); const spreadL = Math.max(...Ls) - Math.min(...Ls); const medL = median(Ls);
  const offL = per.filter((r) => Math.abs(r.L - medL) > LEN_TOL / 2);
  if (spreadL > LEN_TOL) {
    add('length', 'warn', `Lengths from ${f(Math.min(...Ls) * 100, 2)} to ${f(Math.max(...Ls) * 100, 2)} cm (rows ${list(offL)} differ most). The sheet keeps the effective length the same for every bob — a bob with a longer hook hangs lower, and T goes as √L: ${f(spreadL * 1000, 1)} mm in ${f(Lref * 100, 0)} cm is ${f(((spreadL / Lref) / 2) * Tbar * 1000, 1)} ms in T, against the ${f(u * 1000, 1)} ms you can time to. The last column of the table brings every T to the mean length; the cure is to reset the thread at the bench.`);
  }
  const noRad = per.filter((r) => r.rad.r === null);
  if (noRad.length) add('radius', 'warn', `Rows ${list(noRad)} (${names(noRad)}): no diameter measured, so no radius was added to the length — and nothing says this bob is the same size as the others (the sheet’s second step). L is from the cork to the CENTRE of the bob.`);
  if (dias.length && !zeros.length) add('zero', 'warn', 'You have measured a diameter but not the zero error of the callipers: close the jaws, read the scales, record that, and subtract it.');
  const ds = bobs.map((b) => b.d).filter((d) => d !== null);
  if (ds.length >= 2 && Math.max(...ds) - Math.min(...ds) > SIZE_TOL) {
    const big = bobs.filter((b) => b.d !== null && b.d > mean(ds) + 0.3 * (Math.max(...ds) - Math.min(...ds)));
    add('size', 'warn', `The bobs are not all the same size (diameters ${bobs.filter((b) => b.d !== null).map((b) => `${b.label} ${f(b.d, 1)} mm`).join(', ')}). A bigger bob carries more air with it and is lifted more by it, and meets more drag: its period changes for a reason that has nothing to do with its mass${big.length ? ` — look at ${big.map((b) => b.label).join(', ')}` : ''}. Compare bobs of one size.`);
  }
  const noMass = per.filter((r) => r.m === null);
  if (noMass.length) add('no-mass', 'info', `Rows ${list(noMass)} (${names(noMass)}): no mass written down. Put the bob on the balance, wait for the stability mark, and record it.`);
  const untared = bobs.filter((b) => { const w = massOfBob(weighs, b.id); return w.n && !w.tared; });
  if (untared.length) add('balance', 'info', `Weighed without taring: ${untared.map((b) => b.label).join(', ')}. An electronic balance reads its own offset with the pan empty; press TARE with nothing on it first.`);
  const unsettled = bobs.filter((b) => !massOfBob(weighs, b.id).stable);
  if (unsettled.length) add('unsettled', 'warn', `Written down before the balance had settled: ${unsettled.map((b) => b.label).join(', ')}. Wait for the stability mark.`);
  const zeroed = bobs.filter((b) => massOfBob(weighs, b.id).loaded);
  if (zeroed.length) add('tared-loaded', 'warn', `The mass of ${zeroed.map((b) => b.label).join(', ')} reads about zero: the balance was tared with the bob on the pan. Take it off, tare, and weigh again.`);
  const brief = per.filter((r) => 0.042 / r.t > 0.003);
  if (brief.length) add('brief', 'warn', `Rows ${list(brief)} timed for less than 14 s: the two presses of the watch are then more than 0.3 % of the time. Time twenty swings.`);
  const wide = per.filter((r) => r.ang > AMP_LIMIT);
  if (wide.length) add('amplitude', 'warn', `Rows ${list(wide)}: the bob was drawn aside by more than ${AMP_LIMIT}° (${wide.map((r) => `${f(r.ang, 0)}°`).join(', ')}): the period of a wide swing is longer by about θ²/16 — ${f((wide[0].theta ** 2 / 16) * 100, 1)} % at ${f(wide[0].ang, 0)}°.`);
  const fast = per.filter((r) => r.speed > 1);
  if (fast.length) add('fast', 'warn', `Rows ${list(fast)} were timed with the bench clock running faster than real time (×${fast.map((r) => r.speed).join(', ×')}): your thumb’s delay is multiplied by the same factor, and the periods scatter more than the error you quote.`);

  /* A wild point: far from the rest, by a measure that wild points cannot move. */
  let wild = [];
  if (per.length >= 5 && distinct >= 4) {
    const med = median(T1s); const mad = median(T1s.map((x) => Math.abs(x - med))); const thr = Math.max(0.03, 4 * 1.4826 * mad);
    wild = per.filter((r) => Math.abs(r.T1 - med) > thr);
    if (wild.length) add('wild', 'warn', `Row${wild.length > 1 ? 's' : ''} ${list(wild)} ${wild.length > 1 ? 'are' : 'is'} far from the others (T out by ${wild.map((r) => `${f(Math.abs(r.T1 - med) * 1000, 0)} ms`).join(', ')}): a swing miscounted, the watch started a swing late, or the thread changed after you noted it. Time that bob again.`);
  }

  const slope100 = fit ? fit.slope * 100 * 1000 : NaN; const se100 = fit && Number.isFinite(fit.seSlope) ? fit.seSlope * 100 * 1000 : NaN;
  const lines = [];
  if (per.length >= 2) {
    lines.push({ key: 'range', text: `periods brought to L = ${f(Lref * 100, 2)} cm: from ${f(Math.min(...bobT), 4)} to ${f(Math.max(...bobT), 4)} s — a difference of ${f(range * 1000, 1)} ms`, hero: false });
    lines.push({ key: 'unc', text: `error in T from the watch: ${REACTION} s reaction ÷ ${f(Nbar, 0)} swings = ${f(u * 1000, 1)} ms`, hero: false });
    if (fit) lines.push({ key: 'trend', text: `change of T for every 100 g of mass: ${slope100 >= 0 ? '+' : '−'}${f(Math.abs(slope100), 1)}${Number.isFinite(se100) ? ` ± ${f(se100, 1)}` : ''} ms`, hero: false });
  }
  if (verdict === 'independent') lines.push({ key: 'verdict', text: `Within ${f(2 * u * 1000, 0)} ms the period is the same for every bob: it does not depend on the mass.`, hero: true });
  else if (verdict === 'depends') lines.push({ key: 'verdict', text: `The periods differ by more than the watch can explain — something other than the mass is changing between your bobs.`, hero: true });

  /* The graph: each period, less the mean, against the mass, with the band the watch allows. */
  const x1 = Math.max(...weighed.map((r) => r.m), 10) * 1.08;
  const series = [
    { name: 'T less its mean, against m', points: weighed.map((r) => [r.m, (r.T1 - Tbar) * 1000]), colour: '#38bdf8' },
    { name: 'the error of the watch', points: [], colour: '#94a3b8', line: [[0, u * 1000], [x1, u * 1000]] },
    { name: 'the error of the watch, below', points: [], colour: '#94a3b8', line: [[0, -u * 1000], [x1, -u * 1000]] },
    ...(fit ? [{ name: 'line through your points', points: [], colour: '#fbbf24', line: [[0, (fit.intercept - Tbar) * 1000], [x1, (fit.intercept + fit.slope * x1 - Tbar) * 1000]] }] : []),
  ];
  const table = per.map((r) => {
    const notes = [];
    if (r.rad.r === null) notes.push('no radius'); if (r.m === null) notes.push('no mass'); if (r.ang > AMP_LIMIT) notes.push(`${f(r.ang, 0)}° swing`); if (r.speed > 1) notes.push(`clock ×${r.speed}`);
    if (r.N < 10) notes.push('few swings'); if (wild.includes(r)) notes.push('off the rest'); if (Math.abs(r.L - Lref) > LEN_TOL) notes.push('length differs');
    if (ds.length >= 2 && r.rad.d !== null && Math.abs(r.rad.d - median(ds)) > SIZE_TOL) notes.push('another size');
    return { id: `${r.n}`, n: r.n, bob: r.bobLabel, m: r.m === null ? '—' : f(r.m, 2), d: r.rad.d === null ? '—' : f(r.rad.d, 1), ell: f(r.ell * 100, 2), L: f(r.L * 100, 2), N: `${r.N}`, t: f(r.t, 2), T: f(r.T, 3), T1: f(r.T1, 4), ang: f(r.ang, 1), note: notes.join('; ') };
  });

  const truth = revealed ? truthOf(per, { Lref }) : null;
  return { empty: false, table, rows: per, bobs, fit, Lref, range, u, verdict, flags, series, lines, truth, wild: wild.map((r) => r.n), distinct, Tbar, slope100, se100, trendSig };
}

/** After `reveal`: what each run really was, and what these bobs would do at one true length with nothing else different — the answer to the question the sheet asks. */
function truthOf(per, { Lref }) {
  const med = (a) => median(a);
  const dMed = med(per.map((r) => r.hidden.dMm));
  const rows = per.map((r) => {
    const h = r.hidden; const out = [];
    const periods = h.span / h.Treal; const dN = Math.round(periods - r.N);
    if (Math.abs(periods - r.N) > 0.3) out.push(dN > 0 ? `the bob made ${f(periods, 1)} swings in that time, you counted ${r.N}` : `you counted ${r.N}, the bob made ${f(periods, 1)}`);
    if (h.stale) out.push('the thread had been changed after you noted the length');
    if (h.held) out.push('the watch was started while the bob was still held');
    if (h.ampOver) out.push(`the swing was wider than ${AMP_LIMIT}° (${f(h.ampStart, 1)}°)`);
    if (h.side > 0.06) out.push(`it went round in an ellipse (${f(h.side * 100, 0)} % as wide sideways as along)`);
    if (h.droop >= 0.001) out.push(`the stand sagged ${f(h.droop * 1000, 1)} mm under this bob, which made the pendulum that much longer than you measured`);
    if (Math.abs(h.dMm - dMed) > SIZE_TOL) out.push(`this bob is ${f(h.dMm, 1)} mm across, the others about ${f(dMed, 0)} mm`);
    if (r.m !== null && Math.abs(r.m - h.mTrue * 1000) > 0.08) out.push(`weighed ${f(r.m, 2)} g, really ${f(h.mTrue * 1000, 2)} g`);
    const dL = (r.L - h.Ltrue) * 1000; const dT = ((r.T - h.Treal) / h.Treal) * 100;
    return { n: r.n, Ltrue: h.Ltrue, dL, Treal: h.Treal, dT, notes: out, m: h.mTrue * 1000 };
  });
  /* The bobs of the notebook, each at the same true length and on the stand that held them: the small-swing period, with every effect in it. */
  const seen = new Map();
  for (const r of per) if (!seen.has(r.bob)) seen.set(r.bob, r);
  const at = [...seen.values()].map((r) => {
    const bob = ALL_BOBS[r.bob]; const stand = STANDS[r.hidden.standId ?? 'heavy']; const radius = bob.dMm / 2000;
    const p = derive({ bob, stand, ell: Lref - radius, pivot: 0 });
    return { bob: r.bob, label: r.bobLabel, m: p.m * 1000, T0: p.T0 };
  });
  const sameSize = at.filter((b) => Math.abs(ALL_BOBS[b.bob].dMm - dMed) <= SIZE_TOL);
  const spread = (list) => (list.length >= 2 ? Math.max(...list.map((b) => b.T0)) - Math.min(...list.map((b) => b.T0)) : NaN);
  return { rows, at, spreadAll: spread(at), spreadSame: spread(sameSize), Lref };
}
