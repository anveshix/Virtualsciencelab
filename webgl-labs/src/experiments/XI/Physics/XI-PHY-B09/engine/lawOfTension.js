/**
 * XI-PHY-B09 — the notebook of "law of tension: resonant length against tension at constant frequency". Pure: no React, no store. `analyseTension` is what the student's own rows come to:
 * each row is the distance between the bridges' inner edges, read against the scale, at which the rider was thrown off a wire driven by one fork, and the mass the student wrote down as
 * the tension's (the weights alone, or the weights and the hanger). It finds l/√T for every load and its spread, the line of l against √T through the origin (its slope gives
 * μ = 1/(2f × slope)²), the exponent of the law from the logarithms (the law says one half), what a fourfold load did, and says what in the rows themselves could have spoiled them — a hanger
 * left out, a fork changed, loads that hardly differ, a dry pulley, a length off the peak or at the second resonance or thrown by a clang, every length found from the same side, a wire past
 * its elastic limit — and, only after `reveal`, what the wire really was: its mass per unit length against the marked one, where it yields, the real tension and how far each length stood
 * from the resonance. What the bench really did travels with each row under `hidden`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { mean, sd, f } from '../../../../../shared/pendulum/notebook.js';
import { FORKS, G, WIRES } from '../../../../../shared/sonometer/physics.js';

export const CFG = {
  code: 'XI-PHY-B09',
  title: 'Law of tension of a stretched wire',
  subtitle: 'CBSE Class XI · Waves · at constant frequency the resonant length of a wire is proportional to the square root of its tension: l/√T is constant',
  camera: { position: [0.02, 1.32, 1.95], fov: 38, target: [0.03, 0.56, 0], min: 0.8, max: 4.5, polar: [0.3, 1.65] },
};
export const MIN_LOADS = 5;
/** A length this far (mm) from where the wire resonates is outside the stretch over which the rider is thrown. */
export const OFF_MM = 1.5;
export const EMPTY = { empty: true, table: [], rows: [], n: 0, flags: [], lines: [], series: [], truth: null, ratio: NaN, sdev: NaN, spread: NaN, slope: NaN, se: NaN, mu: NaN, fit: null, expo: NaN };

const side = { 1: 'longer', '-1': 'shorter' };

export function analyseTension({ rows, revealed, hangerKg = 0.5, weightKg = 0.5, wireId }) {
  if (!rows.length) return EMPTY;
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const per = rows.map((r) => {
    const M = (r.counted ? hangerKg : 0) + r.nW * weightKg; const T = M * G;
    return { ...r, hz: FORKS[r.forkId], l: r.lcm, M, T, x: Math.sqrt(T), ratio: T > 0 ? r.lcm / Math.sqrt(T) : NaN };
  });
  const use = per.filter((r) => r.T > 0); const n = use.length; const nAll = per.length;
  const forks = new Set(per.map((r) => r.hz)); const hz = mean(per.map((r) => r.hz));
  const mR = n ? mean(use.map((r) => r.ratio)) : NaN; const sR = n > 1 ? sd(use.map((r) => r.ratio)) : NaN; const spread = (100 * sR) / mR;
  const sxx = use.reduce((s, r) => s + r.T, 0); const slope = use.reduce((s, r) => s + r.x * r.l, 0) / sxx;
  const se = n > 1 ? Math.sqrt(use.reduce((s, r) => s + (r.l - slope * r.x) ** 2, 0) / (n - 1) / sxx) : NaN;
  const fit = n >= 3 ? linearFit(use.map((r) => [r.x, r.l])) : null;
  const lg = n >= 3 && use.every((r) => r.l > 0) ? linearFit(use.map((r) => [Math.log(r.T), Math.log(r.l)])) : null;
  const mu = n ? 1 / (2 * hz * (slope / 100)) ** 2 : NaN;
  const w = WIRES[wireId ?? per[0].wireId]; const muMarked = (w.rho * Math.PI * w.d * w.d) / 4;
  const distinctT = new Set(use.map((r) => r.T.toFixed(3))).size;

  if (distinctT < MIN_LOADS) add('few', 'info', `Only ${distinctT} different load${distinctT === 1 ? '' : 's'}: the sheet asks for at least ${MIN_LOADS} tensions. With few points a slip in one of them is the whole graph.`);
  if (n >= 3 && Math.max(...use.map((r) => r.T)) / Math.min(...use.map((r) => r.T)) < 4) add('range', 'info', 'The heaviest load is less than four times the lightest: over so short a range a line through the points and a curve look alike. Quadrupling the load is what shows the length doubling.');
  if (forks.size > 1) add('forks', 'warn', `The fork was not the same for every row (${[...forks].join(', ')} Hz): the law of tension is for a constant frequency.`);
  const noHanger = per.filter((r) => !r.counted);
  if (noHanger.length) add('hanger', 'warn', `Row${noHanger.length > 1 ? 's' : ''} ${list(noHanger)}: the hanger was left out of the mass. It hangs on the wire too (${f(hangerKg * 1000, 0)} g), so every tension is short by ${f(hangerKg * G, 2)} N; the graph bends and the line misses the origin.`);
  const silent = per.filter((r) => !r.ringing);
  if (silent.length) add('silent', 'warn', `Row${silent.length > 1 ? 's' : ''} ${list(silent)}: no fork was ringing when the length was read. A length found without the wire being driven is a guess.`);
  const off = per.filter((r) => r.ringing && r.hidden.mode === 1 && Math.abs(r.hidden.dev) > OFF_MM && !r.hidden.over);
  if (off.length) add('offpeak', 'warn', `Row${off.length > 1 ? 's' : ''} ${list(off)}: the bridges were not where the wire resonates (the rider is thrown only within a millimetre or two of the right length). Slide the bridge past the place and back, and take the middle of where the rider goes.`);
  const harm = per.filter((r) => r.ringing && r.hidden.mode >= 2 && Math.abs(r.hidden.dev) <= OFF_MM + 1);
  if (harm.length) add('harmonic', 'warn', `Row${harm.length > 1 ? 's' : ''} ${list(harm)}: the wire was resonating in ${harm[0].hidden.mode} loops, not one: l is ${harm[0].hidden.mode} half-wavelengths, so it is ${harm[0].hidden.mode} times too long. Look for the first resonance, the shortest length at which the rider goes.`);
  const over = per.filter((r) => r.hidden.over);
  if (over.length) add('overtone', 'warn', `Row${over.length > 1 ? 's' : ''} ${list(over)}: the rider was thrown by the fork's clang (overtones at about six times its pitch, from a strike on the bench), not by the pitch it is marked with. Strike on the rubber pad.`);
  const hard = per.filter((r) => r.surface === 'bench' && !r.hidden.over);
  if (hard.length) add('bench', 'info', `Row${hard.length > 1 ? 's' : ''} ${list(hard)}: the fork was struck on the bench. It rings louder, so the rider is thrown over a wider stretch of lengths (the first throw is early), and the clang can throw it where the pitch would not. Strike on the rubber pad.`);
  const fixed = per.filter((r) => r.eye === 'fixed');
  if (fixed.length) add('parallax', 'warn', `Row${fixed.length > 1 ? 's' : ''} ${list(fixed)}: both bridge edges were read from one place. A bridge's top edge stands 2.4 cm above the scale, so seen from one place the scale seems stretched (by about ${f(100 * 0.024 / (0.5 - 0.024), 0)} %) and the length reads long. Look from straight above each edge in turn.`);
  const wet = per.filter((r) => r.hidden.wire !== 'sound');
  if (wet.length) add('stretched', 'warn', `Row${wet.length > 1 ? 's' : ''} ${list(wet)}: the load was beyond the wire's elastic limit: the wire was creeping longer and thinner, so it was not the same wire from reading to reading (μ was falling). A wire loaded this far is spoilt: fit another.`);
  const dir = (r) => (r.sides.length === 1 ? r.sides[0] : 0);
  if (nAll >= 4 && dir(per[0]) !== 0 && per.every((r) => dir(r) === dir(per[0]))) add('side', 'info', `Every length was found with the bridge going ${side[dir(per[0])]}: the rider is thrown a little before the middle of the stretch over which it can be, each time on the same side, so every l is ${dir(per[0]) > 0 ? 'short' : 'long'} by about half of that stretch. Approach from both sides and take the middle.`);
  const dry = per.filter((r) => !r.oiled && r.hidden.pulley !== 'free');
  if (dry.length) add('pulley', 'info', `Row${dry.length > 1 ? 's' : ''} ${list(dry)}: the pulley had not been oiled or tapped since the load changed, so it held the wire back a little (a fraction of a percent of the tension, one way when weights go on and the other when they come off): the tension was not quite the weight hung.`);
  if (n >= 4 && !noHanger.length) {
    const srt = use.slice().sort((a, b) => a.T - b.T); const heavy = srt.slice(Math.ceil(n / 2)); const mh = mean(heavy.map((r) => r.ratio)); const sh = heavy.length > 1 ? sd(heavy.map((r) => r.ratio)) / mh : 0;
    const eff = srt[0].ratio / mh - 1;
    if (Math.abs(eff) > Math.max(0.02, 4 * sh)) add('trend', 'info', `l/√T is ${f(100 * Math.abs(eff), 1)} % ${eff > 0 ? 'higher' : 'lower'} at your lightest load than at the heavy ones. ${eff > 0 ? 'A stiff wire is sharper than a string, the more so when it is slack: at the lightest loads the length is a little long. A thinner wire comes closer to the law.' : 'A wire that was creeping, or a pulley that held the wire back more at the light loads, would do it.'}`);
  }

  const lines = [];
  if (n >= 2) lines.push({ key: 'ratio', hero: true, text: `l/√T = ${f(mR, 3)} ± ${f(sR, 3)} cm/√N (spread ${f(spread, 2)} %) over ${n} loads` });
  else if (n === 1) lines.push({ key: 'ratio', hero: true, text: `l/√T = ${f(mR, 3)} cm/√N from one load` });
  else lines.push({ key: 'ratio', hero: true, text: 'every load so far is zero: write down the mass that hangs' });
  if (n) {
    lines.push({ key: 'slope', text: `l against √T through the origin: slope = ${f(slope, 3)}${Number.isFinite(se) ? ` ± ${f(se, 3)}` : ''} cm/√N` });
    lines.push({ key: 'mu', text: `μ = 1/(2f × slope)² = ${f(mu * 1000, 3)} g m⁻¹ with f = ${f(hz, 0)} Hz; the marked ${w.mark} and ρ = ${w.rho} kg m⁻³ give ${f(muMarked * 1000, 3)} g m⁻¹ (${f(100 * Math.abs(mu / muMarked - 1), 1)} % ${mu >= muMarked ? 'above' : 'below'})` });
  }
  if (lg) lines.push({ key: 'expo', text: `l ∝ T^p with p = ${f(lg.slope, 3)}${Number.isFinite(lg.seSlope) ? ` ± ${f(lg.seSlope, 3)}` : ''} from the logarithms (the law says ½)` });
  if (fit) lines.push({ key: 'free', text: `the line not forced through the origin: slope ${f(fit.slope, 3)} cm/√N, cuts the l axis at ${f(fit.intercept, 2)}${Number.isFinite(fit.seIntercept) ? ` ± ${f(fit.seIntercept, 2)}` : ''} cm, r² = ${f(fit.r2, 4)}` });
  if (n >= 2) {
    const lo = use.reduce((a, b) => (b.T < a.T ? b : a)); const hi = use.reduce((a, b) => (Math.abs(b.T / lo.T - 4) < Math.abs(a.T / lo.T - 4) ? b : a));
    if (hi !== lo && Math.abs(hi.T / lo.T - 4) < 0.35) lines.push({ key: 'quad', text: `from ${f(lo.M, 2)} kg to ${f(hi.M, 2)} kg (×${f(hi.T / lo.T, 2)}) the length went ×${f(hi.l / lo.l, 3)}: ×${f(Math.sqrt(hi.T / lo.T), 3)} is what the law says` });
  }

  const table = per.map((r) => {
    const notes = [];
    if (!r.counted) notes.push('hanger left out');
    if (!r.ringing) notes.push('no fork ringing');
    else if (r.rider !== 'thrown') notes.push('rider not thrown');
    if (forks.size > 1) notes.push(`${r.hz} Hz`);
    return { id: r.id, n: r.n, M: f(r.M, 2), T: f(r.T, 2), x: f(r.x, 3), l: f(r.l, 2), ratio: Number.isFinite(r.ratio) ? f(r.ratio, 3) : '–', note: notes.join('; ') };
  });
  const xEnd = (n ? Math.max(...use.map((r) => r.x)) : 1) * 1.05;
  const series = [
    { name: 'your readings', points: use.map((r) => [r.x, r.l]), colour: '#38bdf8' },
    { name: 'the line through the origin', points: [], colour: '#a78bfa', line: [[0, 0], [xEnd, (Number.isFinite(slope) ? slope : 0) * xEnd]] },
  ];
  return { empty: false, table, rows: per, n, flags, lines, series, ratio: mR, sdev: sR, spread, slope, se, mu, fit, expo: lg ? lg.slope : NaN, muMarked, truth: revealed ? truthOf(per, wireId ?? per[0].wireId) : null };
}

/** What the wire really was, and what each length really measured. */
function truthOf(per, wireId) {
  const h0 = per[0].hidden; const P = h0.P; const w = WIRES[wireId];
  const rows = per.map((r) => {
    const h = r.hidden; const notes = [];
    notes.push(`${h.dev >= 0 ? '+' : '−'}${f(Math.abs(h.dev), 1)} mm from ${h.mode === 1 ? 'the resonance' : `the ${h.mode}-loop resonance`}`);
    const real = h.T / G; const said = r.M;
    if (r.T > 0 && Math.abs(real / said - 1) > 0.004) notes.push(`tension ${f(h.T, 2)} N for ${f(said * G, 2)} N written (${real > said ? '+' : '−'}${f(100 * Math.abs(real / said - 1), 1)} %${!r.counted ? ', hanger left out' : ''})`);
    if (!r.counted) notes.push(`the hanger really weighed ${f(h.hanger * 1000, 0)} g`);
    if (h.mode > 1) notes.push(`${h.mode} loops`);
    if (h.over) notes.push('thrown by the overtone');
    if (Math.abs(h.shift) > 0.3) notes.push(`parallax stretched the length by ${f(h.shift, 1)} mm (eye in one place)`);
    if (h.wire !== 'sound') notes.push(`wire creeping: ${f(h.creep * 100, 2)} % longer already`);
    return { n: r.n, dev: h.dev, notes };
  });
  const fd = mean(per.map((r) => r.hidden.fd)); const mu = mean(per.map((r) => r.hidden.mu));
  return { mu, muMarked: P.muMarked, d: P.d * 1000, dMarked: w.d * 1000, hanger: h0.hanger * 1000, yieldKg: P.Ty / G, slope: 100 / (2 * fd * Math.sqrt(mu)), Ty: P.Ty, rows };
}
