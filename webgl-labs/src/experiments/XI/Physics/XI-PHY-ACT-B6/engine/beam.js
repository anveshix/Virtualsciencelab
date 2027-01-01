/** A wooden scale as an Euler–Bernoulli beam. Pure. Loads in grams, spans in cm, depression in metres (positive down). */
import { parallaxOf } from '../../../../../shared/station/createStation.js';

export const CFG = {
  code: 'XI-PHY-ACT-B6', g: 9.81, loads: [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500], nominalB: 28, nominalD: 6, density: 700,
  camera: { position: [0.1, 1.5, 3.3], fov: 38, target: [0, 0.82, 0], min: 1, max: 7 },
};

export const drawHidden = (rnd) => ({
  E: (1.02 + rnd() * 0.18) * 1e10, b: 27.4 + rnd() * 1.2, d: 5.9 + rnd() * 0.45, offset: 20 + rnd() * 30, creep: 0.012 + rnd() * 0.008,
});
export const freshBench = () => ({ arr: 'cantilever', span: 50, load: 0, y: 0, vy: 0, creep: 0, zeros: {}, mb: null, md: null });

export const inertia = (bMm, dMm) => (bMm / 1000) * (dMm / 1000) ** 3 / 12;
/** The static depression of the loaded point (end, or middle), weight of the scale included. */
export function staticDepression(s, load = s.load) {
  const L = s.span / 100; const EI = s.hidden.E * inertia(s.hidden.b, s.hidden.d);
  const W = (load / 1000) * CFG.g; const w = CFG.density * (s.hidden.b / 1000) * (s.hidden.d / 1000) * CFG.g;
  return s.arr === 'cantilever' ? (W * L ** 3) / (3 * EI) + (w * L ** 4) / (8 * EI) : (W * L ** 3) / (48 * EI) + (5 * w * L ** 4) / (384 * EI);
}
/** Natural frequency (Hz) of the loaded scale, for the ringing. */
const frequency = (s) => { const y = Math.max(staticDepression(s), 1e-5); return Math.min(9, (1 / (2 * Math.PI)) * Math.sqrt(CFG.g / y)); };

export function advance(s, dt) {
  const target = staticDepression(s) * (1 + s.creep);
  const w = 2 * Math.PI * frequency(s); const z = 0.07;
  let v = s.vy + (w * w * (target - s.y) - 2 * z * w * s.vy) * dt;
  let y = s.y + v * dt;
  if (Math.abs(target - y) < 2e-6 && Math.abs(v) < 2e-5) { v = 0; y = target; }
  const drift = s.load > 0 ? s.hidden.creep : s.hidden.creep * 0.18;                    // it creeps under load and does not quite come back
  return { y, vy: v, creep: s.creep + (drift * (s.load > 0 ? 1 : 0.5) - s.creep) * Math.min(1, dt / 40) };
}
export const settledBeam = (s) => Math.abs(s.vy) < 0.0006 && Math.abs(s.y - staticDepression(s) * (1 + s.creep)) < 0.0002;

/** The pointer against the millimetre scale, mm. */
export const pointer = (s) => s.hidden.offset + s.y * 1000 + parallaxOf(s.eye, 0.4);
export const zeroKey = (s) => `${s.arr}|${s.span}`;
export const readMm = (s, noise = 0) => Math.round((pointer(s) + noise) * 10) / 10;

export function readRow(s, { g }) {
  if (!settledBeam(s)) return { refuse: ['ringing', 'The scale is still moving', 'Wait until the pointer is steady before you read it.'] };
  if (!s.load) return { refuse: ['empty', 'Hang a load first', 'Note the empty position with “Note the unloaded reading”.'] };
  const zero = s.zeros[zeroKey(s)];
  if (zero === undefined) return { refuse: ['zero', 'No unloaded reading for this arrangement', 'Take the load off, wait, and note the unloaded reading at this span.'] };
  const reading = readMm(s, g() * 0.05); const y = +(reading - zero).toFixed(1); const N = (s.load / 1000) * CFG.g;
  return {
    row: { n: s.rows.length + 1, arr: s.arr === 'cantilever' ? 'end-loaded' : 'middle-loaded', L: s.span, loadG: s.load, N: +N.toFixed(3), zero, reading, y, perN: +(y / N).toFixed(2), truth: { measured: s.mb !== null && s.md !== null, b: s.mb ?? CFG.nominalB, d: s.md ?? CFG.nominalD, eye: s.eye } },
  };
}

export function analyse(rows) {
  const keys = [...new Set(rows.map((r) => `${r.arr}|${r.L}`))];
  const groups = keys.map((k) => {
    const g = rows.filter((r) => `${r.arr}|${r.L}` === k);
    const slope = g.reduce((p, r) => p + r.N * r.y, 0) / g.reduce((p, r) => p + r.N * r.N, 0);          // mm per newton
    const last = g.at(-1); const I = inertia(last.truth.b, last.truth.d); const L = last.L / 100;
    const E = (L ** 3) / ((last.arr === 'end-loaded' ? 3 : 48) * I * (slope / 1000));
    return { arr: g[0].arr, L: g[0].L, n: g.length, loads: new Set(g.map((r) => r.loadG)).size, slope, E };
  });
  const E = groups.length ? groups.reduce((p, x) => p + x.E, 0) / groups.length : NaN;
  const ratio = groups.find((a) => a.arr === 'end-loaded' && groups.some((b) => b.arr === 'middle-loaded' && b.L === a.L));
  const pair = ratio ? ratio.slope / groups.find((b) => b.arr === 'middle-loaded' && b.L === ratio.L).slope : NaN;
  const flags = [];
  if (groups.some((g) => g.loads < 3)) flags.push('Take at least three different loads for each span and arrangement.');
  if (rows.some((r) => !r.truth.measured)) flags.push('Breadth and thickness were not measured: nominal 28 mm × 6 mm was assumed — thickness cubed magnifies any error.');
  if (rows.length && groups.length === groups.filter((g) => g.arr === groups[0].arr).length) flags.push('Now try the other arrangement with the same span and compare the slopes.');
  if (rows.some((r) => r.truth.eye !== 'centre')) flags.push('Readings were taken with the eye off the level of the pointer.');
  const series = groups.map((g) => { const pts = rows.filter((r) => r.arr === g.arr && r.L === g.L); const Nmax = Math.max(...pts.map((r) => r.N)); return { name: `${g.arr}, ${g.L} cm`, points: pts.map((r) => [r.N, r.y]), line: [[0, 0], [Nmax, g.slope * Nmax]] }; });
  return { n: rows.length, groups, E, pair, flags, series };
}
