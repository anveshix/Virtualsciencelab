/**
 * XI-PHY-ACT-A7 — the notebook of "dissipation of energy of a simple pendulum". Pure: no React, no store. `analyseDamping` is what the student's own readings come to: each reading is a
 * position on a horizontal metre scale at an end of the swing, the amplitude is its distance from the rest position they read on the same scale, the square of it is the energy (to a
 * constant), and a straight line through ln A² against t gives the decay constant b and the time in which the energy halves. It says what in the readings themselves could have spoiled
 * that — a rest position not read, an eye in a different place, a reading taken between the ends, a run too short for the decay, amplitudes the scale cannot resolve — and, only after
 * `reveal`, what the pendulum really did: the true amplitudes, where the energy went, and how the decay constant changes as the swing dies. What the bench really did travels with each
 * row under `hidden`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { decayRates } from '../../../../../shared/pendulum/physics.js';
import { mean, median, f } from '../../../../../shared/pendulum/notebook.js';

export const CFG = {
  code: 'XI-PHY-ACT-A7',
  title: 'Dissipation of energy of a simple pendulum',
  subtitle: 'CBSE Class XI · Oscillations · the amplitude read against a metre scale at the end of each swing, at regular intervals; the square of it, the energy, plotted against time',
  camera: { position: [0.6, 1.2, 3.6], fov: 40, target: [0, 1.0, 0], min: 1.2, max: 8, polar: [0.45, 1.75] },
};
/** The four bobs of the sheet. */
export const BOBS_USED = ['brass', 'steel', 'wood', 'pith'];
/** The sheet asks for at least this many readings. */
export const MIN_ROWS = 6;
/** Below this amplitude (cm) one millimetre of the scale is more than 5 % of it. */
export const SMALL_CM = 2;
/** How well one amplitude is read: ±1 mm (cm). A² is then good to twice that fraction. */
export const SIGMA_CM = 0.1;
/** What the eye can do against a scale: judging where a bob that is turning back stands, where one that is moving does, the thumb on the watch, the rest position of a bob that hangs still (m, m, s, m). */
export const READ_SD = { end: 0.0008, now: 0.003, time: 0.1, rest: 0.0003 };
/** The scale is read to this (m); the parallax at it is `PARALLAX.scale`, in physics.js. */
export const SCALE_LC = 0.0005;

export const EMPTY = {
  empty: true, table: [], rows: [], fit: null, b: NaN, seb: NaN, half: NaN, lost: NaN, curve: null, flags: [], lines: [], sq: [], ln: [], truth: null, used: 0, fall: NaN,
};

/** The rest position the student read for a bench: the mean of their notes, and with which eye. With no notes the scale's own middle mark is all there is to go on. */
function restOf(rest, bench) {
  const rs = rest.filter((r) => r.bench === bench);
  return rs.length ? { x: mean(rs.map((r) => r.x)), n: rs.length, eyes: new Set(rs.map((r) => r.eye)) } : { x: 0.5, n: 0, eyes: new Set() };
}

export function analyseDamping({ rows, rest }, { revealed = false } = {}) {
  if (!rows.length) return { ...EMPTY, empty: rest.length === 0 };
  const cache = new Map(); const restFor = (bench) => { if (!cache.has(bench)) cache.set(bench, restOf(rest, bench)); return cache.get(bench); };
  const per = rows.map((r) => {
    const rs = restFor(r.bench); const A = Math.abs(r.x - rs.x); const Acm = A * 100;
    return { ...r, rs, A, Acm, A2: Acm * Acm, ln: Acm > 0 ? Math.log(Acm * Acm) : NaN, u: Acm > 0 ? (2 * SIGMA_CM) / Acm : NaN };
  });
  const used = per.filter((r) => Number.isFinite(r.ln)); const byT = used.slice().sort((a, b) => a.t - b.t);
  const first = byT[0]; const last = byT.at(-1);
  for (const r of per) r.E = first ? (r.A2 / first.A2) * 100 : NaN;                   // the energy left, as a percentage of the first reading's

  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const pt = (r) => [r.t, r.ln];
  const fit = byT.length >= 3 && new Set(byT.map((r) => r.t)).size >= 3 ? linearFit(byT.map(pt)) : null;
  const slope = fit ? fit.slope : NaN; const seSlope = fit && Number.isFinite(fit.seSlope) ? fit.seSlope : NaN;
  const b = -slope / 2; const seb = seSlope / 2;
  const half = b > 0 ? Math.LN2 / (2 * b) : NaN;
  const lost = first && last && first !== last ? 1 - last.A2 / first.A2 : NaN;
  const fall = first && last && first !== last ? 1 - last.A / first.A : NaN;

  /* Does the decay constant change as the swing dies? Drag that goes as the speed squared gives a b that is proportional to the amplitude. */
  let curve = null;
  if (byT.length >= MIN_ROWS) {
    const h = Math.floor(byT.length / 2); const a = byT.slice(0, h); const z = byT.slice(byT.length - h);
    const fa = linearFit(a.map(pt)); const fz = linearFit(z.map(pt));
    curve = { h, b1: -fa.slope / 2, b2: -fz.slope / 2, se1: fa.seSlope / 2, se2: fz.seSlope / 2, A1: mean(a.map((r) => r.Acm)), A2: mean(z.map((r) => r.Acm)) };
  }
  const curved = !!curve && curve.b2 > 0 && curve.b1 > 1.25 * curve.b2 && curve.b1 - curve.b2 > 2.5 * Math.hypot(curve.se1, curve.se2);

  /* What the readings themselves show. */
  const noRest = per.filter((r) => r.rs.n === 0);
  if (noRest.length) add('no-rest', 'warn', `Rows ${list(noRest)}: no rest position read on the scale, so the amplitude is taken from its 50.00 cm mark — which is wherever the scale was laid, not where the bob hangs. Every amplitude is then out by the same amount, on one side of the swing too big and on the other too small. Let the bob hang still, read the scale against it, and note it.`);
  const wrongEye = per.filter((r) => r.rs.n > 0 && !r.rs.eyes.has(r.eye));
  if (wrongEye.length) add('eye', 'warn', `Rows ${list(wrongEye)}: read with the eye ${[...new Set(wrongEye.map((r) => r.eye))].join(' / ')}, the rest position with the eye ${[...new Set(wrongEye.flatMap((r) => [...r.rs.eyes]))].join(' / ')}. Against a scale below the bob a ticks seem to shift when the eye is off to the side; read from one place the shift is the same in both and cancels in the amplitude, read from two it does not.`);
  const now = per.filter((r) => r.how === 'now');
  if (now.length) add('now', 'warn', `Rows ${list(now)}: read at an arbitrary moment, not at an end of the swing. A bob that is moving is somewhere between its ends: the reading is smaller than the amplitude by an amount you cannot know. Wait for the bob to turn back, and read it there.`);
  const pushed = per.filter((r) => r.style === 'push');
  if (pushed.length) add('push', 'warn', `Rows ${list(pushed)}: the bob was let go with a push. It then goes round in an ellipse, whose long axis turns slowly: the end of the swing along the scale is no longer the amplitude, and what you read rises and falls as the ellipse turns. The sheet says to let go gently.`);
  const lightStand = per.filter((r) => r.standId === 'light');
  if (lightStand.length) add('stand', 'info', `Rows ${list(lightStand)}: on the light stand. A support that gives takes energy from the swing, and a good deal of the decay you measure is then the stand’s, not the air’s; the sheet asks for a rigid support.`);
  const drafty = per.filter((r) => r.mediumId === 'draught');
  if (drafty.length) add('draught', 'info', `Rows ${list(drafty)}: in a draught. Gusts push the bob and add their own drag: the decay becomes irregular and, on the whole, faster.`);
  if (used.length < MIN_ROWS) add('few', 'info', `${used.length} reading${used.length === 1 ? '' : 's'} so far: the sheet asks for at least ${MIN_ROWS}, taken at regular intervals until the amplitude has fallen appreciably.`);
  const small = used.filter((r) => r.Acm < SMALL_CM);
  if (small.length) add('small', 'info', `Rows ${list(small)}: the amplitude is under ${SMALL_CM} cm. A reading is good to about 1 mm, which is more than ${f(100 * SIGMA_CM / SMALL_CM, 0)} % of ${SMALL_CM} cm in A and twice that in A²: these points pull the line about more than they tell it.`);
  const short = !!fit && used.length >= 3 && (fall < 0.15 || Math.abs(slope) < 3 * seSlope);
  if (short) add('short', 'warn', `The amplitude fell by only ${f(fall * 100, 0)} % between your first and last readings${Number.isFinite(seSlope) ? `, and the slope of ln A² is ${f(slope, 5)} ± ${f(seSlope, 5)} per second` : ''}. A reading is good to about 1 mm, so most of that fall is within what you can read: let the pendulum swing for much longer between readings, until the amplitude has fallen appreciably.`);
  if (curved) add('curved', 'info', `The decay slows as the swing dies: b from your first ${curve.h} readings is ${f(curve.b1, 5)} per second, from your last ${curve.h} ${f(curve.b2, 5)}. Drag that goes as the speed alone would give the same b throughout; the air drags a moving bob in proportion to its speed squared, and that drag is smaller when the swing is smaller. A single b describes the whole run only roughly.`);

  /* The results and the graphs. */
  const lines = [];
  if (fit) {
    lines.push({ key: 'b', text: `decay constant b = ${f(b, 5)}${Number.isFinite(seb) ? ` ± ${f(seb, 5)}` : ''} s⁻¹`, hero: true });
    lines.push({ key: 'slope', text: `slope of ln A² against t: ${f(slope, 5)}${Number.isFinite(seSlope) ? ` ± ${f(seSlope, 5)}` : ''} s⁻¹ — b is minus half of it`, hero: false });
    lines.push({ key: 'half', text: b > 0 ? `the energy halves in ln 2 ÷ 2b = ${f(half, 1)} s` : 'the amplitude did not fall: there is no half-life to find', hero: false });
    if (Number.isFinite(lost)) lines.push({ key: 'lost', text: `energy lost between the first and the last reading: ${f(lost * 100, 0)} %`, hero: false });
    lines.push({ key: 'r2', text: `r² of the straight line through ln A² = ${f(fit.r2, 4)}`, hero: false });
    if (curve) lines.push({ key: 'curve', text: `b from the first ${curve.h} readings ${f(curve.b1, 5)}, from the last ${curve.h} ${f(curve.b2, 5)} s⁻¹`, hero: false });
  }
  const t0 = byT.length ? byT[0].t : 0; const t1 = byT.length ? byT.at(-1).t : 1;
  const curvePts = fit ? Array.from({ length: 41 }, (_, i) => { const t = t0 + ((t1 - t0) * i) / 40; return [t, Math.exp(fit.intercept + fit.slope * t)]; }) : [];
  const sq = [
    { name: 'A² from your readings', points: used.map((r) => [r.t, r.A2]), colour: '#38bdf8' },
    ...(fit ? [{ name: 'the exponential through ln A²', points: [], colour: '#fbbf24', line: curvePts }] : []),
  ];
  const ln = [
    { name: 'ln A² from your readings', points: used.map((r) => [r.t, r.ln]), colour: '#38bdf8' },
    ...(fit ? [{ name: 'least-squares line', points: [], colour: '#fbbf24', line: [[t0, fit.intercept + fit.slope * t0], [t1, fit.intercept + fit.slope * t1]] }] : []),
  ];
  const table = per.map((r) => {
    const notes = [];
    if (r.how === 'now') notes.push('not at an end'); if (r.rs.n === 0) notes.push('rest not read'); if (r.rs.n > 0 && !r.rs.eyes.has(r.eye)) notes.push(`eye ${r.eye}`);
    if (Number.isFinite(r.Acm) && r.Acm < SMALL_CM) notes.push(`under ${SMALL_CM} cm`); if (r.style === 'push') notes.push('pushed');
    return { id: `${r.n}`, n: r.n, t: f(r.t, 2), end: r.side, x: f(r.x * 100, 2), A: f(r.Acm, 2), A2: f(r.A2, 2), lnA2: Number.isFinite(r.ln) ? f(r.ln, 3) : '—', u: Number.isFinite(r.u) ? f(r.u, 3) : '—', E: Number.isFinite(r.E) ? f(r.E, 1) : '—', note: notes.join('; ') };
  });

  const truth = revealed ? truthOf(per, byT, curve) : null;
  return { empty: false, table, rows: per, fit, b, seb, slope, seSlope, half, lost, fall, curve, curved, flags, lines, sq, ln, truth, used: used.length };
}

/** After `reveal`: what each reading really was, what the same readings would have given with perfect eyes, and where the energy went. */
function truthOf(per, byT, curve) {
  const dead = (r) => !Number.isFinite(r.ln);
  const rows = per.map((r) => {
    const h = r.hidden; const out = [];
    if (r.how === 'now' && h.phase < 0.97) out.push(`the bob was ${f(h.phase * 100, 0)} % of the way to its end when you read it`);
    if (r.rs.n === 0) out.push(`the scale reads ${f((0.5 + h.place) * 100, 2)} cm with the bob at rest, not 50.00: this amplitude is out by ${f(Math.abs(h.place) * 1000, 1)} mm for that`);
    if (r.rs.n > 0 && !r.rs.eyes.has(r.eye)) out.push('the parallax of your eye was not the same as for the rest position, and shifts this amplitude by up to 3 mm');
    if (h.sideFrac > 0.1) out.push(`the bob was also swinging sideways, ${f(h.sideFrac * 100, 0)} % as far as along the scale`);
    return { n: r.n, Atrue: h.Atrue * 100, dA: (r.A - h.Atrue) * 1000, notes: out };
  });
  const live = byT.filter((r) => !dead(r));
  const ft = live.length >= 3 ? linearFit(live.map((r) => [r.t, Math.log((r.hidden.Atrue * 100) ** 2)])) : null;     // the real amplitudes, at the times the student wrote
  const a = live[0]; const z = live.at(-1);
  if (!a) return { rows, bTrue: NaN, seTrue: NaN, b1: NaN, b2: NaN, A1: NaN, A2: NaN, shares: null, curved: false };
  const p = a.hidden.p; const A1 = a.hidden.Atrue; const A2 = z.hidden.Atrue; const Am = Math.sqrt(A1 * A2);
  const r1 = decayRates(p, A1); const r2 = decayRates(p, A2); const rm = decayRates(p, Am);
  const shares = { stokes: rm.stokes / rm.total, pivot: rm.pivot / rm.total, bob: rm.bob / rm.total, thread: rm.thread / rm.total };
  return { rows, bTrue: ft ? -ft.slope / 2 : NaN, seTrue: ft && Number.isFinite(ft.seSlope) ? ft.seSlope / 2 : NaN, b1: r1.total, b2: r2.total, A1: A1 * 100, A2: A2 * 100, shares, curved: !!curve };
}

export { median };
