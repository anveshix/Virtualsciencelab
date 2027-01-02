/**
 * XII-PHY-A06 — the notebook of "frequency of the AC mains by a sonometer". Pure: no React, no store. `analyseMains` is what the student's own rows come to: each row is the distance between
 * the bridges' inner edges, read against the scale, at which the rider was thrown off a wire driven by the mains through a magnet, and the mass written down as the tension's. For each load
 * it finds the frequency the wire was driven at, f = (1/2l)√(T/μ) with μ from the reel's marked diameter, takes the mean, divides it by the student's divisor (one for a horseshoe magnet on a
 * wire carrying the current, two for an electromagnet pulling an iron wire) and compares it with 50 Hz as the sheet does, (50 − f)/50; the line of l against √T gives the same frequency from
 * its slope. It says what in the rows themselves could have spoiled them — the divisor that does not go with the magnet, an electromagnet on a brass wire, an iron wire in a horseshoe magnet
 * answering at both frequencies, a magnet away from the middle, the hanger left out, a dry pulley, a length off the peak or at the second resonance, one side only, an eye in one place — and,
 * only after `reveal`, what the mains really did while the readings were taken and what the wire really was. What the bench really did travels with each row under `hidden`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { mean, sd, f } from '../../../../../shared/pendulum/notebook.js';
import { G, WIRES } from '../../../../../shared/sonometer/physics.js';

export const CFG = {
  code: 'XII-PHY-A06',
  title: 'Frequency of the AC mains by a sonometer',
  subtitle: 'CBSE Class XII · Alternating current · the wire resonates at the frequency that drives it: a horseshoe magnet drives it at the mains, an electromagnet at twice the mains',
  camera: { position: [0.02, 1.32, 1.95], fov: 38, target: [0.03, 0.56, 0], min: 0.8, max: 4.5, polar: [0.3, 1.65] },
};
export const MIN_LOADS = 4;
export const NOMINAL = 50;
export const OFF_MM = 2.5;
/** How many times the mains' frequency the wire is driven at by each arrangement. */
export const MULT = { permanentMagnet: 1, electromagnet: 2 };
export const EMPTY = { empty: true, table: [], rows: [], n: 0, flags: [], lines: [], series: [], truth: null, driven: NaN, mains: NaN, sdev: NaN, spread: NaN, errPct: NaN, slope: NaN, mu: NaN, fGraph: NaN, mult: 1 };

const side = { 1: 'longer', '-1': 'shorter' };
const DRIVER_LABEL = { permanentMagnet: 'horseshoe magnet', electromagnet: 'electromagnet' };

export function analyseMains({ rows, revealed, hangerKg = 0.25, weightKg = 0.25, wireId, state }) {
  if (!rows.length) return EMPTY;
  const mult = state?.mult ?? 1;
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const w = WIRES[wireId ?? rows[0].wireId]; const muM = (w.rho * Math.PI * w.d * w.d) / 4;
  const per = rows.map((r) => {
    const M = (r.counted ? hangerKg : 0) + r.nW * weightKg; const T = M * G; const l = r.lcm;
    return { ...r, M, T, x: Math.sqrt(T), l, fd: T > 0 ? Math.sqrt(T / muM) / (2 * (l / 100)) : NaN };
  });
  const use = per.filter((r) => r.T > 0 && Number.isFinite(r.fd)); const n = use.length; const nAll = per.length;
  const driven = n ? mean(use.map((r) => r.fd)) : NaN; const sdv = n > 1 ? sd(use.map((r) => r.fd)) : NaN; const spread = (100 * sdv) / driven;
  const mains = driven / mult; const errPct = ((NOMINAL - mains) / NOMINAL) * 100;
  const sxx = use.reduce((s, r) => s + r.T, 0); const slope = n ? use.reduce((s, r) => s + r.x * r.l, 0) / sxx : NaN;
  const fGraph = n ? Math.sqrt(1 / muM) / (2 * (slope / 100)) : NaN;
  const distinctT = new Set(use.map((r) => r.T.toFixed(3))).size;

  const wrong = per.filter((r) => (MULT[r.driver] ?? 1) !== mult);
  if (wrong.length) {
    const dr = wrong[0].driver;
    add('multiplier', 'warn', dr === 'electromagnet'
      ? `Row${wrong.length > 1 ? 's' : ''} ${list(wrong)}: an electromagnet attracts the iron wire on both half cycles, twice every cycle, so the wire is driven at twice the mains frequency. Your divisor is ${mult}: the mean driven frequency has to be halved.`
      : `Row${wrong.length > 1 ? 's' : ''} ${list(wrong)}: a horseshoe magnet on a wire carrying the current pushes it up and then down, once every cycle: it is driven at the mains frequency itself, so there is nothing to halve. Your divisor is ${mult}.`);
  }
  if (new Set(per.map((r) => r.driver)).size > 1) add('drivers', 'warn', 'The magnet was changed between rows: the horseshoe magnet drives at the mains and the electromagnet at twice it, so the rows are not of one frequency.');
  const nopull = per.filter((r) => r.driver === 'electromagnet' && !WIRES[r.wireId].ferro);
  if (nopull.length) add('nopull', 'warn', `Row${nopull.length > 1 ? 's' : ''} ${list(nopull)}: an electromagnet attracts iron and nothing else: a brass wire is not moved by it, so no resonance can be found. Use the steel wire, or the horseshoe magnet.`);
  const mix = per.filter((r) => r.driver === 'permanentMagnet' && WIRES[r.wireId].ferro);
  if (mix.length) add('mix', 'warn', `Row${mix.length > 1 ? 's' : ''} ${list(mix)}: an iron wire in a horseshoe magnet's field is pushed by the current once a cycle and is also magnetised and pulled twice a cycle: it answers at the mains frequency and at twice it, and the rider can be thrown at either. A brass wire with the horseshoe magnet is the clean arrangement.`);
  const doubled = per.filter((r) => r.hidden.over && WIRES[r.wireId].ferro);
  if (doubled.length) add('doublef', 'warn', `Row${doubled.length > 1 ? 's' : ''} ${list(doubled)}: the rider was thrown by the response at twice the mains frequency, not the push at the mains: that length goes with 2 × mains.`);
  if (distinctT < MIN_LOADS) add('few', 'info', `Only ${distinctT} different load${distinctT === 1 ? '' : 's'}: the sheet asks for at least ${MIN_LOADS} tensions. The frequency from each should come out the same.`);
  const noHanger = per.filter((r) => !r.counted);
  if (noHanger.length) add('hanger', 'warn', `Row${noHanger.length > 1 ? 's' : ''} ${list(noHanger)}: the hanger was left out of the mass. It hangs on the wire too (${f(hangerKg * 1000, 0)} g), so every tension is short by ${f(hangerKg * G, 2)} N and every frequency comes out low.`);
  const off0 = per.filter((r) => Math.abs(r.magnetX - 0.5) > 0.15 && r.ringing);
  if (off0.length) add('magnet', 'info', `Row${off0.length > 1 ? 's' : ''} ${list(off0)}: the magnet was not at the middle of the wire. At the middle it drives the loop's biggest swing; towards an end it drives little (and none of the second loop at the middle).`);
  const silent = per.filter((r) => !r.ringing && !nopull.includes(r));
  if (silent.length) add('silent', 'warn', `Row${silent.length > 1 ? 's' : ''} ${list(silent)}: nothing was driving the wire when the length was read (the supply was off). A length found without the wire being driven is a guess.`);
  const off = per.filter((r) => r.ringing && r.hidden.mode === 1 && Math.abs(r.hidden.dev) > OFF_MM && !r.hidden.over);
  if (off.length) add('offpeak', 'warn', `Row${off.length > 1 ? 's' : ''} ${list(off)}: the bridges were not where the wire resonates (the rider is thrown only within a few millimetres of the right length). Slide the bridge past the place and back, and take the middle of where the rider goes.`);
  const harm = per.filter((r) => r.ringing && r.hidden.mode >= 2 && Math.abs(r.hidden.dev) <= OFF_MM + 1 && !r.hidden.over);
  if (harm.length) add('harmonic', 'warn', `Row${harm.length > 1 ? 's' : ''} ${list(harm)}: the wire was resonating in ${harm[0].hidden.mode} loops, not one: l is ${harm[0].hidden.mode} half-wavelengths, so f comes out ${harm[0].hidden.mode} times too small. Look for the first resonance, the shortest length at which the rider goes.`);
  const fixed = per.filter((r) => r.eye === 'fixed');
  if (fixed.length) add('parallax', 'warn', `Row${fixed.length > 1 ? 's' : ''} ${list(fixed)}: both bridge edges were read from one place. A bridge's top edge stands 2.4 cm above the scale, so seen from one place the scale seems stretched (by about ${f(100 * 0.024 / (0.5 - 0.024), 0)} %) and the length reads long. Look from straight above each edge in turn.`);
  const dir = (r) => (r.sides.length === 1 ? r.sides[0] : 0);
  if (nAll >= 4 && dir(per[0]) !== 0 && per.every((r) => dir(r) === dir(per[0]))) add('side', 'info', `Every length was found with the bridge going ${side[dir(per[0])]}: the rider is thrown a little before the middle of the stretch over which it can be, each time on the same side, so every l is ${dir(per[0]) > 0 ? 'short' : 'long'} by about half of that stretch. Approach from both sides and take the middle.`);
  const dry = per.filter((r) => !r.oiled && r.hidden.pulley !== 'free');
  if (dry.length) add('pulley', 'info', `Row${dry.length > 1 ? 's' : ''} ${list(dry)}: the pulley had not been oiled or tapped since the load changed, so it held the wire back a little (a fraction of a percent of the tension): the tension was not quite the weight hung.`);
  if (n >= 4) {
    const tr = linearFit(use.map((r) => [r.T, r.fd])); const rng = Math.max(...use.map((r) => r.T)) - Math.min(...use.map((r) => r.T));
    if (Number.isFinite(tr.seSlope) && Math.abs(tr.slope) > 2.5 * tr.seSlope && Math.abs(tr.slope * rng) > 0.015 * driven && !noHanger.length) add('trend', 'info', `The frequency from each load ${tr.slope > 0 ? 'grows' : 'falls'} with the tension (${f((100 * tr.slope * rng) / driven, 1)} % across your loads): it should not depend on it. Something that changes with the load is in the readings: the pulley, a stiff wire, or lengths read from one side.`);
  }

  const lines = [];
  if (n) {
    lines.push({ key: 'mains', hero: true, text: `mains frequency = ${f(mains, 1)} Hz (the driven ${f(driven, 1)} Hz ÷ ${mult}); ${f(Math.abs(errPct), 1)} % ${errPct >= 0 ? 'below' : 'above'} 50 Hz` });
    lines.push({ key: 'driven', text: `driven frequency from each load: ${f(driven, 1)}${Number.isFinite(sdv) ? ` ± ${f(sdv, 1)}` : ''} Hz (spread ${f(spread, 2)} %) over ${n} load${n === 1 ? '' : 's'}` });
    lines.push({ key: 'graph', text: `from the slope of l against √T through the origin (${f(slope, 2)} cm/√N): driven ${f(fGraph, 1)} Hz, mains ${f(fGraph / mult, 1)} Hz` });
    lines.push({ key: 'mu', text: `μ = ρπd²/4 = ${f(muM * 1000, 3)} g m⁻¹ for the marked ${w.mark} (ρ = ${w.rho} kg m⁻³): f goes as 1/√μ, so 1 % in μ is 0.5 % in f` });
  } else lines.push({ key: 'mains', hero: true, text: 'every load so far is zero: write down the mass that hangs' });

  const table = per.map((r) => {
    const notes = [];
    if (!r.counted) notes.push('hanger left out');
    if (!r.ringing) notes.push(r.driver === 'electromagnet' && !WIRES[r.wireId].ferro ? 'brass: not attracted' : 'nothing driving');
    else if (r.rider !== 'thrown') notes.push('rider not thrown');
    return { id: r.id, n: r.n, M: f(r.M, 2), T: f(r.T, 2), x: f(r.x, 3), l: f(r.l, 2), fd: Number.isFinite(r.fd) ? f(r.fd, 1) : '–', note: notes.join('; ') };
  });
  const xEnd = (n ? Math.max(...use.map((r) => r.x)) : 1) * 1.05;
  const series = [
    { name: 'your readings', points: use.map((r) => [r.x, r.l]), colour: '#38bdf8' },
    { name: 'the line through the origin', points: [], colour: '#a78bfa', line: [[0, 0], [xEnd, (Number.isFinite(slope) ? slope : 0) * xEnd]] },
  ];
  return { empty: false, table, rows: per, n, flags, lines, series, driven, mains, sdev: sdv, spread, errPct, slope, mu: muM, fGraph, mult, truth: revealed ? truthOf(per, w) : null };
}

/** What the mains really did while the readings were taken, what the wire really was, and what each length really measured. */
function truthOf(per, w) {
  const h0 = per[0].hidden; const P = h0.P;
  const at = per.map((r) => r.hidden.fd / (MULT[r.driver] ?? 1));
  const rows = per.map((r, i) => {
    const h = r.hidden; const notes = [];
    notes.push(`${h.dev >= 0 ? '+' : '−'}${f(Math.abs(h.dev), 1)} mm from ${h.mode === 1 ? 'the resonance' : `the ${h.mode}-loop resonance`}`);
    notes.push(`the mains was ${f(at[i], 2)} Hz`);
    if (Math.abs(r.magnetX - 0.5) > 0.15) notes.push(`magnet at ${f(100 * r.magnetX, 0)} % along`);
    if (!r.counted) notes.push(`the hanger really weighed ${f(h.hanger * 1000, 0)} g`);
    if (h.mode > 1) notes.push(`${h.mode} loops`);
    if (h.over) notes.push('thrown by the double-frequency response');
    if (Math.abs(h.shift) > 0.3) notes.push(`parallax stretched the length by ${f(h.shift, 1)} mm (eye in one place)`);
    return { n: r.n, dev: h.dev, notes };
  });
  return { mainsMean: mean(at), mainsMin: Math.min(...at), mainsMax: Math.max(...at), mu: mean(per.map((r) => r.hidden.mu)), muMarked: P.muMarked, d: P.d * 1000, dMarked: w.d * 1000, rows };
}
