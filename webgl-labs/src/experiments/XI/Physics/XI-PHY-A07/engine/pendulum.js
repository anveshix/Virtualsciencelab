/**
 * XI-PHY-A07 — the notebook of the simple pendulum. Pure: no React, no store. `analysePendulum` is what the student's own rows come to — the length of each pendulum from the rule
 * and the callipers, the period from the watch and the count, the line of T² against L, and g from its slope — together with what is wrong with them that the rows themselves show.
 * What the bench really did (how long the pendulum really was, how many swings it really made) is carried in each row under `hidden` and is read only after `reveal`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { G } from '../../../../../shared/pendulum/physics.js';

export const CFG = {
  code: 'XI-PHY-A07',
  title: 'Simple pendulum: L–T² and g',
  subtitle: 'CBSE Class XI · Oscillations · time twenty swings at each of several lengths, plot T² against L, find g from the slope and the length of the second’s pendulum from the graph',
  camera: { position: [0.55, 1.5, 3.5], fov: 40, target: [0, 1.28, 0], min: 1.2, max: 8, polar: [0.45, 1.75] },
};
export const BOBS_ON_SHELF = ['steel', 'brass', 'lead', 'wood'];
/** The sheet’s limit on how far the bob is drawn aside, degrees. */
export const AMP_LIMIT = 15;
const FOUR_PI2 = 4 * Math.PI * Math.PI;
export const TRUE_G = G;

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => { if (a.length < 2) return NaN; const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (a.length - 1)); };
const median = (a) => { const b = a.slice().sort((x, y) => x - y); const n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; };
const f = (x, dp) => (Number.isFinite(x) ? x.toFixed(dp) : '—');
const deg = (x) => (x * 180) / Math.PI;

/** The radius of a bob from the callipers: the mean of its diameters less the mean zero error — and what is missing if the notebook lacks either. */
export function radiusOf(dias, zeros, bob) {
  const d = dias.filter((x) => x.bob === bob).map((x) => x.obs);
  const z = zeros.map((x) => x.obs);
  if (!d.length) return { r: null, d: null, zero: z.length ? mean(z) : null, n: 0, hasZero: z.length > 0 };
  const zero = z.length ? mean(z) : 0; const dd = mean(d) - zero;
  return { r: dd / 2000, d: dd, zero: z.length ? mean(z) : null, n: d.length, hasZero: z.length > 0 };
}

export const EMPTY = { empty: true, table: [], rows: [], fit: null, g: NaN, sg: NaN, g0: NaN, gMean: NaN, gSd: NaN, L2: NaN, offset: NaN, flags: [], series: [], lines: [], truth: null };

/** Theil–Sen line: the median of the slopes between pairs, and the median intercept. It is not pulled by a wild point the way least squares is, so it can say which point is wild. */
function robustLine(pts) {
  const s = []; for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) if (pts[j][0] !== pts[i][0]) s.push((pts[j][1] - pts[i][1]) / (pts[j][0] - pts[i][0]));
  const a = median(s); return { a, b: median(pts.map((p) => p[1] - a * p[0])) };
}

export function analysePendulum({ rows, dias, zeros }, { revealed = false } = {}) {
  if (!rows.length) return { ...EMPTY, empty: dias.length === 0 && zeros.length === 0 };
  const per = rows.map((r) => {
    const rad = radiusOf(dias, zeros, r.bob);
    const L = r.ell + (rad.r ?? 0); const T = r.t / r.N; const T2 = T * T;
    const theta = Math.asin(Math.min(1, r.pull / L));
    return { ...r, rad, L, T, T2, theta, ang: deg(theta) };
  });
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');

  const pts = per.map((r) => [r.L, r.T2]);
  const fit = linearFit(pts); const a = fit.slope; const b = fit.intercept;
  const g = FOUR_PI2 / a; const sg = Number.isFinite(fit.seSlope) ? (g * fit.seSlope) / a : NaN;
  const a0 = pts.reduce((x, p) => x + p[0] * p[1], 0) / pts.reduce((x, p) => x + p[0] * p[0], 0); const g0 = FOUR_PI2 / a0;
  const gi = per.map((r) => (FOUR_PI2 * r.L) / r.T2);
  const L2 = (4 - b) / a; const offset = b / a;

  /* What the rows themselves show. */
  const lengths = []; for (const r of per.slice().sort((x, y) => x.L - y.L)) if (!lengths.length || r.L - lengths.at(-1) > 0.005) lengths.push(r.L);
  if (lengths.length < 5) add('few-lengths', 'info', `${lengths.length} length${lengths.length === 1 ? '' : 's'} so far: the sheet asks for at least five, spread widely, so that the slope means something.`);
  else if (lengths.at(-1) / lengths[0] < 1.8) add('narrow', 'warn', `Your lengths run from ${f(lengths[0] * 100, 0)} to ${f(lengths.at(-1) * 100, 0)} cm: a short stretch of the line, and a small error in one point tilts it. Spread them over a wider range.`);
  const brief = per.filter((r) => 0.042 / r.t > 0.003);
  if (brief.length) add('brief', 'warn', `Rows ${list(brief)} timed for less than 14 s: the two presses of the watch (each good to a few hundredths of a second) are then more than 0.3 % of the time. Time twenty swings.`);
  const wide = per.filter((r) => r.ang > AMP_LIMIT);
  if (wide.length) add('amplitude', 'warn', `Rows ${list(wide)}: the bob was drawn aside by more than ${AMP_LIMIT}° (${wide.map((r) => `${f(r.ang, 0)}°`).join(', ')}). The period of a wide swing is longer than the formula's by about θ²/16 — ${f((wide[0].theta ** 2 / 16) * 100, 1)} % at ${f(wide[0].ang, 0)}° — and g comes out too small.`);
  const noRad = per.filter((r) => r.rad.r === null);
  if (noRad.length) add('radius', 'warn', `Rows ${list(noRad)}: no radius of the bob has been added to the length. L is the distance from the cork to the CENTRE of the bob — measure the bob's diameter with the callipers (and their zero error).`);
  if (dias.length && !zeros.length) add('zero', 'warn', 'You have measured a diameter but not the zero error of the callipers: close the jaws, read the scales, record that, and subtract it.');
  const fast = per.filter((r) => r.speed > 1);
  if (fast.length) add('fast', 'warn', `Rows ${list(fast)} were timed with the bench clock running faster than real time (×${fast.map((r) => r.speed).join(', ×')}). Your thumb's delay is then multiplied by the same factor.`);

  /* A wild point, by a line that wild points cannot pull. */
  let wild = [];
  if (per.length >= 5 && lengths.length >= 4) {
    const rl = robustLine(pts); const res = pts.map((p) => p[1] - (rl.a * p[0] + rl.b)); const thr = Math.max(0.03, 3 * 1.4826 * median(res.map(Math.abs)));
    wild = per.filter((_, i) => Math.abs(res[i]) > thr);
    if (wild.length) add('wild', 'warn', `Row${wild.length > 1 ? 's' : ''} ${list(wild)} lie${wild.length > 1 ? '' : 's'} off the line the others make (T² is out by ${wild.map((r) => `${f(Math.abs(res[per.indexOf(r)]), 2)} s²`).join(', ')}). A swing miscounted by one, the watch started a swing late, or the length changed after you noted it: repeat that length, and drop the reading if you cannot account for it.`);
  }
  const good = per.filter((r) => !wild.includes(r));
  if (per.length >= 3 && Number.isFinite(fit.seIntercept) && Math.abs(b) > 2 * fit.seIntercept && Math.abs(offset) > 0.003) {
    const cause = noRad.length ? 'The radius of the bob is missing from L: that alone puts the line to the left of where it should be.' : 'A constant error in every length — the radius not added, the hook or the loop of thread not allowed for, the zero of the rule — moves the whole line sideways.';
    add('intercept', 'info', `The line does not pass through the origin: it cuts the T² axis at ${f(b, 3)} s², which is the same as every L being ${f(Math.abs(offset) * 100, 1)} cm ${offset > 0 ? 'too short' : 'too long'}. ${cause} The slope is not affected by it; g from one reading, T = 2π√(L/g), is.`);
  }
  if (per.length >= 4 && fit.r2 < 0.995 && !wild.length) add('scatter', 'info', `The points scatter about the line more than the watch alone would make them (r² = ${f(fit.r2, 4)}): look at how the bob was released and at the count.`);

  /* The line, from what the student plotted (only the rows they could not account for may be left out, and that is theirs to do). */
  const xs = per.map((r) => r.L); const x1 = Math.max(...xs);
  const series = [
    { name: 'T² against L', points: per.map((r) => [r.L, r.T2]) },
    ...(Number.isFinite(a) ? [{ name: 'line', points: [], colour: '#fbbf24', line: [[0, b], [x1 * 1.05, a * x1 * 1.05 + b]] }] : []),
  ];
  const table = per.map((r) => {
    const notes = [];
    if (r.rad.r === null) notes.push('no radius'); if (r.ang > AMP_LIMIT) notes.push(`${f(r.ang, 0)}° swing`); if (r.speed > 1) notes.push(`clock ×${r.speed}`); if (r.N < 10) notes.push('few swings');
    if (wild.includes(r)) notes.push('off the line');
    return { id: `${r.n}`, n: r.n, bob: r.bobLabel, ell: f(r.ell * 100, 2), rad: r.rad.r === null ? '—' : f(r.rad.r * 100, 2), L: f(r.L * 100, 2), N: `${r.N}`, t: f(r.t, 2), T: f(r.T, 3), T2: f(r.T2, 3), pull: f(r.pull * 100, 1), ang: f(r.ang, 1), note: notes.join('; ') };
  });
  const gGood = good.length >= 3 ? linearFit(good.map((r) => [r.L, r.T2])) : null;

  const lines = [];
  if (per.length >= 2) {
    lines.push({ key: 'slope', text: `slope of the line = ${f(a, 3)} s²/m${Number.isFinite(fit.seSlope) ? ` ± ${f(fit.seSlope, 3)}` : ''}`, hero: false });
    lines.push({ key: 'g', text: `g = 4π² ÷ slope = ${f(g, 2)}${Number.isFinite(sg) ? ` ± ${f(sg, 2)}` : ''} m/s²`, hero: true });
    lines.push({ key: 'icpt', text: `intercept on the T² axis = ${f(b, 3)} s²${Number.isFinite(fit.seIntercept) ? ` ± ${f(fit.seIntercept, 3)}` : ''}`, hero: false });
    lines.push({ key: 'L2', text: `second's pendulum (T = 2 s): L = (4 − intercept) ÷ slope = ${f(L2 * 100, 1)} cm`, hero: false });
    lines.push({ key: 'each', text: `g from each reading, 4π²L/T²: mean ${f(mean(gi), 2)}${per.length > 2 ? `, spread ${f(sd(gi), 2)}` : ''} m/s²`, hero: false });
  }

  const truth = revealed ? truthOf(per, { a, b, g }) : null;
  return {
    empty: false, table, rows: per, fit, g, sg, g0, gMean: mean(gi), gSd: sd(gi), L2, offset, flags, series, lines, truth, wild: wild.map((r) => r.n), lengths: lengths.length,
    gGood: gGood ? FOUR_PI2 / gGood.slope : NaN,
  };
}

/** After `reveal`: what each run really was, and what the line should have been. */
function truthOf(per, { g }) {
  const rows = per.map((r) => {
    const h = r.hidden; const out = [];
    const periods = h.span / h.Treal; const dN = Math.round(periods - r.N);
    if (Math.abs(periods - r.N) > 0.3) out.push(dN > 0 ? `the bob made ${f(periods, 1)} swings in that time, you counted ${r.N}` : `you counted ${r.N}, the bob made ${f(periods, 1)}`);
    if (h.stale) out.push('the length had been changed after you noted it');
    if (h.held) out.push('the watch was started while the bob was still held');
    if (h.ampOver) out.push(`the swing was wider than ${AMP_LIMIT}° (${f(h.ampStart, 1)}°)`);
    if (h.side > 0.06) out.push(`it went round in an ellipse (${f(h.side * 100, 0)} % as wide sideways as along)`);
    const dL = (r.L - h.Ltrue) * 1000; const dT = ((r.T - h.Treal) / h.Treal) * 100;
    return { n: r.n, Ltrue: h.Ltrue, dL, Treal: h.Treal, dT, notes: out };
  });
  return { g: TRUE_G, gYours: g, rows };
}

/** Total of the true timing of the bench for a pendulum of length L (pivot to centre) and the bob's own factors, from `derive`: T₀ = 2π√(I/τ). Used by the verifier. */
export const idealT = (L, g = G) => 2 * Math.PI * Math.sqrt(L / g);
