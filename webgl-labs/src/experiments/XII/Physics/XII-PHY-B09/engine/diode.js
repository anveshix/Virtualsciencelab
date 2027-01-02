/**
 * XII-PHY-B09 — what is on the bench, and what a student's notebook comes to. Pure.
 *
 * A diode in a holder, a battery eliminator, a rheostat to use as a potential divider, a box of protective resistance, a milliammeter and a microammeter, two voltmeters. The student
 * wires the forward circuit and the reverse circuit themselves; the bench is the circuit kit's, so what a meter reads is what the solved circuit gives it — loading included.
 */
import { DIODES, METERS, VT, voltmeterPosition } from '../../../../../shared/diode/diodeKit.js';
import { junctionIs } from '../../../../../shared/circuit/parts.js';
import { diodeIG } from '../../../../../shared/circuit/mna.js';

export const CFG = {
  code: 'XII-PHY-B09',
  title: 'p–n junction diode: forward and reverse characteristics',
  subtitle: 'A silicon diode, a germanium diode and an LED, point by point, on a circuit you wire',
  camera: { position: [0, 6.6, 6.0], fov: 41, target: [0, 0, 0.05], min: 2.6, max: 13, polar: [0.25, 1.4] },
  leadR: 0.01,
};

/** The textbook knee of each diode (what the sheet says to expect), used only to size the protective resistor in the working: 0.7 V, 0.3 V, 1.8 V. */
export const KNEE_TEXT = { si: 0.7, ge: 0.3, led: 1.8 };
export const SUPPLY = [3, 6, 9, 12];

const M = Object.fromEntries(METERS.map((m) => [m.id, m]));
export const DEFS = [
  { id: 'bat', kind: 'eliminator', name: 'Battery eliminator', at: [-2.25, -0.95], volts: SUPPLY, r: 0.6, fuse: 1.5 },
  { id: 'k1', kind: 'plugkey', name: 'Plug key K', at: [-1.55, -0.98], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat (potential divider)', at: [-0.4, -0.95], R: 50, rating: 1.5, x0: 0, contact: 0.05 },
  { id: 'pr', kind: 'decbox', name: 'Protective resistor box', at: [1.35, -0.9], decades: [1000, 100, 10, 1], rating: [0.022, 0.07, 0.22, 0.7], contact: 0.004, base: 0.01, start: [0, 2, 0, 0] },
  { id: 'd', kind: 'diode', name: 'Diode in its holder', at: [0.45, 0.02], options: DIODES },
  { ...M.ma, at: [-1.85, 0.95] },
  { ...M.ua, at: [-0.7, 0.95] },
  { ...M.vf, at: [0.45, 0.95] },
  { ...M.vr, at: [1.6, 0.95] },
];
export const meterDef = (id) => DEFS.find((d) => d.id === id);
export { DIODES, VT, voltmeterPosition };

/** The current the diode itself passes in reverse at V volts (at 25 °C): the junction, with its breakdown if it has one, and the leakage across it. */
export function reverseI(o, V) {
  const j = diodeIG({ is: o.is, nvt: o.n * 8.617333262e-5 * 298.15, bv: o.bv, ibv: o.ibv, nbv: o.nbv }, -V);
  return -j.i + V / o.leak;
}

/** The largest current this set-up could send through the diode, with the divider at its top: (E − knee) / (R + the rest of the loop). */
export function iMax({ E, R, dk }) { const knee = KNEE_TEXT[DIODES[dk].id]; return Math.max(0, (E - knee) / (R + 4)); }

/** What the model's own diode does at a current I (A) and temperature T °C: its voltage (junction + bulk), for the truth panel and the verifier. */
export function diodeV(o, I, T = 25) {
  const nvt = o.n * 8.617333262e-5 * (T + 273.15);
  return nvt * Math.log(I / junctionIs(o, T) + 1) + I * o.rs;
}

/* ── What the meters put into a reading, as anyone can work out from the numbers printed on them ─────────────────────────────────────────────── */

/** The resistance of a meter on a range (a voltmeter: so many ohms per volt, times the range). */
export const meterR = (id, range) => { const m = meterDef(id); return m.kind === 'voltmeter' ? m.rPerV * m.ranges[range].fs : m.ranges[range].r; };

/**
 * What a reading carries that did not belong to the diode: with the voltmeter across the diode alone, the current that goes through the voltmeter and is counted by the ammeter; with it across the diode
 * and the ammeter together, the voltage across the ammeter that the voltmeter counts. `frac` is that, as a fraction of the reading it spoils.
 */
export function loading(r) {
  if (r.vpos === 'diode') { const Iv = Math.abs(r.Vv) / meterR(r.vm, r.vRange); return { kind: 'current', amt: Iv, frac: Math.abs(r.Ia) > 0 ? Iv / Math.abs(r.Ia) : 0 }; }
  if (r.vpos === 'diode+meter') { const dV = Math.abs(r.Ia) * meterR(r.am, r.aRange); return { kind: 'volts', amt: dV, frac: Math.abs(r.Vv) > 0 ? dV / Math.abs(r.Vv) : 0 }; }
  return null;
}

/* ── What a notebook comes to ─────────────────────────────────────────────────────────────────────────────────────────────────────────────── */

const NONE = [];
export const EMPTY = { used: 0, other: 0, left: 0, fwd: NONE, rev: NONE, knee: null, op: null, eta: null, revAt: null, zeros: {}, model: null, semiSeries: NONE, flags: NONE };

/** Least squares y = a + b x. */
export function lsq(pts) {
  const n = pts.length; let sx = 0; let sy = 0; let sxx = 0; let sxy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const den = n * sxx - sx * sx; if (!(Math.abs(den) > 1e-30)) return null;
  const b = (n * sxy - sx * sy) / den; return { a: (sy - b * sx) / n, b };
}

/** The knee as a textbook draws it: a straight line through the steep part (every reading from 40 % of the largest current up), run back down to the voltage axis. */
export function kneeOf(pts) {
  const Imax = Math.max(...pts.map((p) => p.I)); if (!(Imax >= 5e-3)) return null;
  const top = pts.filter((p) => p.I >= 0.4 * Imax); if (top.length < 3) return null;
  const f = lsq(top.map((p) => [p.V, p.I])); if (!f || !(f.b > 0)) return null;
  return { V: -f.a / f.b, a: f.a, b: f.b, n: top.length, Imin: Math.min(...top.map((p) => p.I)), Imax, Vmax: Math.max(...top.map((p) => p.V)) };
}

/** The slope of ln I against V in the bend of the curve — where the current is from a tenth of a milliampere to three — is 1 / (η V_T). */
export function etaOf(pts) {
  const win = pts.filter((p) => p.I >= 1e-4 && p.I <= 3e-3); if (win.length < 3) return null;
  const lo = Math.min(...win.map((p) => p.I)); const hi = Math.max(...win.map((p) => p.I)); if (hi < 3 * lo) return null;
  const f = lsq(win.map((p) => [p.V, Math.log(p.I)])); if (!f || !(f.b > 0)) return null;
  return { n: 1 / (f.b * VT), I0: Math.exp(f.a), pts: win.length, Vlo: Math.min(...win.map((p) => p.V)), Vhi: Math.max(...win.map((p) => p.V)), a: f.a, b: f.b, lo, hi };
}

/** The same two extractions on the diode itself, at the currents the student's readings were taken at — what perfect instruments would have given for them. */
export const modelKnee = (o, currents) => kneeOf(currents.map((I) => ({ I, V: diodeV(o, I) })));
export const modelEta = (o, currents) => etaOf(currents.map((I) => ({ I, V: diodeV(o, I) })));

const unique = (xs) => [...new Set(xs)];
/** Where a meter's needle rests with no current, in divisions (the same on every range of a meter: it is the needle that is out, not the scale), from the rests the student noted with the key out. */
const zeroDiv = (zeroRows, meter) => { const z = zeroRows.filter((r) => r.meter === meter && !r.current); return z.length ? z.reduce((a, r) => a + r.div, 0) / z.length : null; };
const lcOf = (meter, range) => { const rg = meterDef(meter).ranges[range]; return rg.fs / rg.div; };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * What the student's notebook comes to, for the diode in the holder: the forward and reverse points (each reading less the rest of its needle, if they noted one), the knee by extrapolation, R and r at
 * an operating point, η from the bend, the reverse current — and whatever is wrong with how the readings were taken. `model` is the diode itself, given only once the true values have been asked for.
 */
export function analyseDiode({ rows, zeroRows }, { dk, model }) {
  if (!rows.length) return EMPTY;
  const mine = rows.filter((r) => r.diode === dk); const other = rows.length - mine.length;
  const good = mine.filter((r) => r.ok); const bad = mine.filter((r) => !r.ok);
  const zeros = {}; const flags = [];
  const pt = (r) => {
    const dV = zeroDiv(zeroRows, r.vm); const dI = zeroDiv(zeroRows, r.am);
    if (dV !== null) zeros[r.vm] = dV * lcOf(r.vm, r.vRange); if (dI !== null) zeros[r.am] = dI * lcOf(r.am, r.aRange);
    return { V: r.Vv - (dV ?? 0) * lcOf(r.vm, r.vRange), I: r.Ia - (dI ?? 0) * lcOf(r.am, r.aRange), r };
  };
  const fwd = good.filter((r) => r.dir === 'forward').map(pt).map((p) => ({ ...p, I: Math.max(p.I, 0) })).sort((a, b) => a.V - b.V);
  const rev = good.filter((r) => r.dir === 'reverse').map(pt).map((p) => ({ V: Math.abs(p.V), I: Math.abs(p.I), r: p.r })).sort((a, b) => a.V - b.V);
  const knee = fwd.length >= 3 ? kneeOf(fwd) : null; const eta = fwd.length >= 3 ? etaOf(fwd) : null;
  const Imax = fwd.length ? Math.max(...fwd.map((p) => p.I)) : 0;
  let op = null;
  const steep = fwd.filter((p) => p.I >= 1e-4).sort((a, b) => a.I - b.I);
  if (steep.length >= 3) {
    const want = Math.min(10e-3, 0.7 * Imax); let i = 1; let best = Infinity;
    for (let k = 1; k < steep.length - 1; k += 1) { const e = Math.abs(Math.log(steep[k].I / want)); if (e < best) { best = e; i = k; } }
    const a = steep[i - 1]; const b = steep[i + 1]; const c = steep[i];
    if (b.I > a.I && b.V > a.V) op = { I: c.I, V: c.V, rdc: c.V / c.I, rac: (b.V - a.V) / (b.I - a.I), th: eta ? (eta.n * VT) / c.I : null };
  }
  const revAt = rev.length ? rev[rev.length - 1] : null;

  /* the flags: how the readings were taken */
  if (other) flags.push(`${plural(other, 'reading')} belong${other === 1 ? 's' : ''} to another diode: they are left out of everything below.`);
  if (bad.length) flags.push(`${plural(bad.length, 'reading')} left out: ${unique(bad.map((r) => r.note.split('; ')[0] || 'not usable')).join('; ')}.`);
  if (mine.length && fwd.length === 0 && rev.length === 0) flags.push('None of the readings for this diode is usable yet.');
  if (fwd.length && fwd.length < 6) flags.push(`Only ${plural(fwd.length, 'forward reading')}: take at least six, with several either side of the bend of the curve.`);
  if (fwd.length >= 3 && fwd.filter((p) => p.I >= 20e-6 && p.I <= 5e-3).length < 4) flags.push('Fewer than four forward readings fall in the bend of the curve, where the current goes from a few microamperes to a few milliamperes: the shape of the knee is guesswork.');
  if (fwd.length >= 3 && Imax < 10e-3) flags.push(`Your forward readings stop at ${(Imax * 1e3).toFixed(1)} mA. The knee is found from the steep part of the curve, which needs readings up to 20–30 mA (the milliammeter’s limit) — never beyond it.`);
  if (rev.length && rev.length < 4) flags.push(`Only ${plural(rev.length, 'reverse reading')}: take at least four, up to about 10 V.`);
  if (revAt && revAt.V < 5) flags.push(`Your reverse readings reach only ${revAt.V.toFixed(1)} V; go up to about 10 V (the voltmeter that reads to 15 V is the one for it).`);
  const loaded = good.map((r) => ({ r, l: loading(r) })).filter((x) => x.l && x.l.frac > 0.05);
  const cur = loaded.filter((x) => x.l.kind === 'current'); const vol = loaded.filter((x) => x.l.kind === 'volts');
  if (cur.length) { const w = cur.reduce((a, x) => (x.l.frac > a.l.frac ? x : a)); flags.push(`In ${plural(cur.length, 'reading')} the voltmeter, across the diode alone, took more than 5 % of what the ammeter shows (up to ${(w.l.frac * 100).toFixed(0)} %, ${(w.l.amt * 1e6).toFixed(0)} µA at ${w.r.Vv.toFixed(2)} V): the ammeter counts the voltmeter’s current as well as the diode’s. Subtract V ÷ R of the voltmeter, or use the arrangement with the voltmeter across the diode and the ammeter together.`); }
  if (vol.length) { const w = vol.reduce((a, x) => (x.l.frac > a.l.frac ? x : a)); flags.push(`In ${plural(vol.length, 'reading')} the voltmeter, across the diode and the ammeter together, counted more than 5 % of its reading across the ammeter (up to ${(w.l.frac * 100).toFixed(0)} %, ${(w.l.amt * 1e3).toFixed(0)} mV): subtract I × R of the ammeter, or put the voltmeter directly across the diode.`); }
  const warm = good.filter((r) => r.warm > 1.5); if (warm.length) flags.push(`${plural(warm.length, 'reading')} taken while the diode was still warming up (its junction was more than 1.5 K from where it settles): its voltage was still falling. Wait a few seconds more.`);
  const seen = unique(good.map((r) => `${r.am}|${r.aRange}`)).concat(unique(good.map((r) => `${r.vm}|${r.vRange}`)));
  for (const key of seen) {
    const [m, rg] = key.split('|'); const range = Number(rg); const def = meterDef(m); const lc = def.ranges[range].fs / def.ranges[range].div;
    const mine2 = good.filter((r) => (r.am === m && r.aRange === range) || (r.vm === m && r.vRange === range));
    const small = Math.min(...mine2.map((r) => Math.abs(def.kind === 'voltmeter' ? r.Vv : r.Ia) / lc));
    if (small < 6 && zeroDiv(zeroRows, m) === null) flags.push(`Your smallest readings on the ${def.name.toLowerCase()} are only ${small.toFixed(1)} divisions: note where its needle rests with the key out (a fifth of a division or more is normal) and the notebook will take that off.`);
  }
  if (zeroRows.some((r) => r.current)) flags.push('A rest noted with current flowing was ignored: take the key out first.');

  /* what the graphs are drawn from */
  const semi = fwd.filter((p) => p.I > 1e-6); const sl = eta ? [[eta.Vlo, eta.a + eta.b * eta.Vlo - Math.log(1e-3)], [eta.Vhi, eta.a + eta.b * eta.Vhi - Math.log(1e-3)]].map(([x, y]) => [Number(x.toFixed(4)), Number(y.toFixed(4))]) : undefined;
  const semiSeries = [{ name: 'ln I (mA) against V', points: semi.map((p) => [Number(p.V.toFixed(4)), Number(Math.log(p.I / 1e-3).toFixed(4))]), colour: '#a78bfa', line: sl }];
  let curve = null;
  if (model) {
    const fw = []; for (let k = 0; k <= 60; k += 1) { const I = 1e-6 * 10 ** (k * (Math.log10(0.03 / 1e-6) / 60)); fw.push([diodeV(model, I), I]); }
    const rv = []; for (let k = 0; k <= 50; k += 1) { const V = k * 0.25; rv.push([V, reverseI(model, V)]); }
    curve = { fwd: fw, rev: rv };
    semiSeries.push({ name: 'the diode itself', points: [], colour: '#34d399', line: fw.filter(([, I]) => I >= 1e-5).map(([V, I]) => [Number(V.toFixed(4)), Number(Math.log(I / 1e-3).toFixed(4))]) });
  }
  return { used: mine.length, other, left: bad.length, fwd, rev, knee, op, eta, revAt, zeros, model: curve, semiSeries, flags };
}
