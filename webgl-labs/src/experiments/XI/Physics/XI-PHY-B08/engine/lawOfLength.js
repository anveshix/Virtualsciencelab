/**
 * XI-PHY-B08 — the notebook of "law of length: frequency against resonant length at constant tension". Pure: no React, no store. `analyseLength` is what the student's own rows come to:
 * each row is the distance between the inner edges of the bridges, read against the scale, at which the rider was thrown off a wire driven by a fork of known frequency. It finds f × l for
 * every fork and its spread, the slope of f against 1/l through the origin (v/2, so v = 2 × slope), μ from v and the tension, and says what in the rows themselves could have spoiled
 * them — a load that changed, a fork that was not ringing, a length taken off the peak or at the second resonance or with the fork's overtone, every length found from the same side, a
 * dry pulley, a wire stretched past its limit — and, only after `reveal`, what the wire really was: its wave speed, its mass per unit length against the marked one, and how far each
 * length stood from the resonance. What the bench really did travels with each row under `hidden`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { mean, sd, f } from '../../../../../shared/pendulum/notebook.js';
import { FORKS, G, WIRES } from '../../../../../shared/sonometer/physics.js';

export const CFG = {
  code: 'XI-PHY-B08',
  title: 'Law of length of a stretched wire',
  subtitle: 'CBSE Class XI · Waves · at constant tension the resonant length of a wire is inversely proportional to the frequency: f × l is constant',
  camera: { position: [0.02, 1.32, 1.95], fov: 38, target: [0.03, 0.56, 0], min: 0.8, max: 4.5, polar: [0.3, 1.65] },
};
export const MIN_FORKS = 4;
/** A length this far (mm) from where the wire resonates is outside the stretch over which the rider is thrown. */
export const OFF_MM = 1.5;
export const EMPTY = { empty: true, table: [], rows: [], n: 0, flags: [], lines: [], series: [], truth: null, mean: NaN, sdev: NaN, spread: NaN, slope: NaN, se: NaN, v: NaN, mu: NaN, fit: null };

const side = { 1: 'longer', '-1': 'shorter' };

export function analyseLength({ rows, revealed, hangerKg = 0.5, weightKg = 0.5 }) {
  if (!rows.length) return EMPTY;
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const per = rows.map((r) => ({ ...r, hz: FORKS[r.forkId], l: r.lcm, x: 1 / r.lcm, prod: FORKS[r.forkId] * r.lcm, M: hangerKg + r.nW * weightKg }));
  const n = per.length; const forks = new Set(per.map((r) => r.hz));
  const mP = mean(per.map((r) => r.prod)); const sP = n > 1 ? sd(per.map((r) => r.prod)) : NaN; const spread = (100 * sP) / mP;
  const sxx = per.reduce((s, r) => s + r.x * r.x, 0); const slope = per.reduce((s, r) => s + r.x * r.hz, 0) / sxx;
  const se = n > 1 ? Math.sqrt(per.reduce((s, r) => s + (r.hz - slope * r.x) ** 2, 0) / (n - 1) / sxx) : NaN;
  const fit = n >= 3 && forks.size >= 3 ? linearFit(per.map((r) => [r.x, r.hz])) : null;
  const v = (2 * slope) / 100; const M = mean(per.map((r) => r.M)); const T = M * G; const mu = T / (v * v);

  if (forks.size < MIN_FORKS) add('few', 'info', `Only ${forks.size} different fork${forks.size === 1 ? '' : 's'}: the sheet asks for at least ${MIN_FORKS}. With few points a slip in one of them is the whole graph.`);
  const loads = new Set(per.map((r) => r.nW));
  if (loads.size > 1) add('tension', 'warn', `The load was not the same for every row (${[...loads].map((k) => f(hangerKg + k * weightKg, 1)).join(', ')} kg): the law of length is for a constant tension.`);
  const silent = per.filter((r) => !r.ringing);
  if (silent.length) add('silent', 'warn', `Row${silent.length > 1 ? 's' : ''} ${list(silent)}: no fork was ringing when the length was read. A length found without the wire being driven is a guess.`);
  const off = per.filter((r) => r.ringing && r.hidden.mode === 1 && Math.abs(r.hidden.dev) > OFF_MM && !r.hidden.over);
  if (off.length) add('offpeak', 'warn', `Row${off.length > 1 ? 's' : ''} ${list(off)}: the bridges were not where the wire resonates (the rider is thrown only within a millimetre or so of the right length). Slide the bridge past the place and back, and take the middle of where the rider goes.`);
  const harm = per.filter((r) => r.ringing && r.hidden.mode >= 2 && Math.abs(r.hidden.dev) <= OFF_MM + 1);
  if (harm.length) add('harmonic', 'warn', `Row${harm.length > 1 ? 's' : ''} ${list(harm)}: the wire was resonating in ${harm[0].hidden.mode} loops, not one: l is ${harm[0].hidden.mode} half-wavelengths, so f × l is ${harm[0].hidden.mode} times too big. Look for the first resonance, the shortest length at which the rider goes.`);
  const over = per.filter((r) => r.hidden.over);
  if (over.length) add('overtone', 'warn', `Row${over.length > 1 ? 's' : ''} ${list(over)}: the rider was thrown by the fork's clang (overtones at about six times its pitch, from a strike on the bench), not by the pitch it is marked with: that length is not f × l at all. Strike on the rubber pad.`);
  const hard = per.filter((r) => r.surface === 'bench' && !r.hidden.over);
  if (hard.length) add('bench', 'info', `Row${hard.length > 1 ? 's' : ''} ${list(hard)}: the fork was struck on the bench. It rings louder, so the rider is thrown over a wider stretch of lengths (the first throw is early), and the clang can throw it where the pitch would not. Strike on the rubber pad.`);
  const fixed = per.filter((r) => r.eye === 'fixed');
  if (fixed.length) add('parallax', 'warn', `Row${fixed.length > 1 ? 's' : ''} ${list(fixed)}: both bridge edges were read from one place. A bridge's top edge stands 2.4 cm above the scale, so seen from one place the scale seems stretched (by about ${f(100 * 0.024 / (0.5 - 0.024), 0)} %) and the length reads long. Look from straight above each edge in turn.`);
  const wet = per.filter((r) => r.hidden.wire !== 'sound');
  if (wet.length) add('stretched', 'warn', `Row${wet.length > 1 ? 's' : ''} ${list(wet)}: the load was beyond the wire's elastic limit: the wire was creeping longer and thinner, so it was not the same wire from reading to reading.`);
  const dir = (r) => (r.sides.length === 1 ? r.sides[0] : 0);
  if (n >= 4 && dir(per[0]) !== 0 && per.every((r) => dir(r) === dir(per[0]))) add('side', 'info', `Every length was found with the bridge going ${side[dir(per[0])]}: the rider is thrown a little before the middle of the stretch over which it can be, each time on the same side, so every l is ${dir(per[0]) > 0 ? 'short' : 'long'} by about half of that stretch (a millimetre). Approach from both sides and take the middle.`);
  const dry = per.filter((r) => !r.oiled && r.hidden.pulley !== 'free');
  if (dry.length) add('pulley', 'info', `Row${dry.length > 1 ? 's' : ''} ${list(dry)}: the pulley had not been oiled or tapped, so it held the wire back a little (a fraction of a percent of the tension) and the tension was not quite the weight hung.`);
  if (n >= 4 && forks.size >= 4) {
    const tr = linearFit(per.map((r) => [r.hz, r.prod])); const rng = Math.max(...per.map((r) => r.hz)) - Math.min(...per.map((r) => r.hz));
    if (Number.isFinite(tr.seSlope) && Math.abs(tr.slope) > 2.5 * tr.seSlope && Math.abs(tr.slope * rng) > 0.015 * mP) add('trend', 'info', `f × l ${tr.slope > 0 ? 'grows' : 'falls'} with frequency (${f((100 * tr.slope * rng) / mP, 1)} % across your forks). ${tr.slope > 0 ? 'A stiff wire is sharper than a string, the more so the shorter it is, so f × l is not quite constant: a thinner wire, or a longer one, comes closer.' : 'The wire also vibrates a little beyond the bridges’ edges (a few tenths of a millimetre), which matters most for the shortest lengths.'}`);
  }

  const lines = [];
  if (n >= 2) lines.push({ key: 'prod', hero: true, text: `f × l = ${f(mP, 0)} ± ${f(sP, 0)} Hz cm (spread ${f(spread, 2)} %) over ${n} readings` });
  else lines.push({ key: 'prod', hero: true, text: `f × l = ${f(mP, 0)} Hz cm from one reading` });
  lines.push({ key: 'v', text: `wave speed on the wire v = 2 × slope = ${f(v, 1)} m s⁻¹` });
  lines.push({ key: 'slope', text: `f against 1/l through the origin: slope = ${f(slope, 0)}${Number.isFinite(se) ? ` ± ${f(se, 0)}` : ''} Hz cm` });
  if (fit) { lines.push({ key: 'free', text: `the line not forced through the origin: slope ${f(fit.slope, 0)}, cuts the f axis at ${f(fit.intercept, 1)}${Number.isFinite(fit.seIntercept) ? ` ± ${f(fit.seIntercept, 1)}` : ''} Hz, r² = ${f(fit.r2, 4)}` }); }
  lines.push({ key: 'mu', text: `μ = T ÷ v² = ${f((T / (v * v)) * 1000, 3)} g m⁻¹ (T = ${f(T, 2)} N for ${f(M, 2)} kg hanging, the hanger counted)` });
  const lmin = Math.min(...per.map((r) => r.l)); const lmax = Math.max(...per.map((r) => r.l));
  lines.push({ key: 'unc', text: `half a millimetre in l is ${f(100 * 0.05 / lmax, 2)} % of your longest length and ${f(100 * 0.05 / lmin, 2)} % of the shortest: compare it with the spread` });

  const table = per.map((r) => {
    const notes = [];
    if (!r.ringing) notes.push('no fork ringing');
    else if (r.rider !== 'thrown') notes.push('rider not thrown');
    if (loads.size > 1) notes.push(`${f(r.M, 1)} kg`);
    return { id: r.id, n: r.n, f: r.hz, M: f(r.M, 2), l: f(r.l, 2), x: f(r.x, 5), prod: f(r.prod, 0), note: notes.join('; ') };
  });
  const xEnd = Math.max(...per.map((r) => r.x)) * 1.05;
  const series = [
    { name: 'your readings', points: per.map((r) => [r.x, r.hz]), colour: '#38bdf8' },
    { name: 'the line through the origin', points: [], colour: '#a78bfa', line: [[0, 0], [xEnd, slope * xEnd]] },
  ];
  return { empty: false, table, rows: per, n, flags, lines, series, mean: mP, sdev: sP, spread, slope, se, v, mu, fit, truth: revealed ? truthOf(per, mP) : null };
}

/** What the wire really was, and what each length really measured. */
function truthOf(per, meanProd) {
  const h0 = per[0].hidden; const P = h0.P; const vs = per.map((r) => Math.sqrt(r.hidden.T / r.hidden.mu));
  const rows = per.map((r) => {
    const h = r.hidden; const notes = [];
    notes.push(`${h.dev >= 0 ? '+' : '−'}${f(Math.abs(h.dev), 1)} mm from ${h.mode === 1 ? 'the resonance' : `the ${h.mode}-loop resonance`}`);
    if (h.mode > 1) notes.push(`${h.mode} loops`);
    if (Math.abs(h.shift) > 0.3) notes.push(`parallax stretched the length by ${f(h.shift, 1)} mm (eye in one place)`);
    if (h.over) notes.push('thrown by the overtone');
    if (h.pulley !== 'free' && !r.oiled) notes.push(`pulley held back ${f(100 * h.phi, 1)} %`);
    return { n: r.n, dev: h.dev, notes };
  });
  return {
    v: mean(vs), T: mean(per.map((r) => r.hidden.T)), Tnominal: mean(per.map((r) => r.hidden.mKg * G)), mu: mean(per.map((r) => r.hidden.mu)), muMarked: P.muMarked, d: P.d * 1000, dMarked: WIRES[per[0].wireId].d * 1000, flHalf: (mean(vs) / 2) * 100,
    meanProd, rows,
  };
}
