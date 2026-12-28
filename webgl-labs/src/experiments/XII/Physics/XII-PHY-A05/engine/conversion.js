/**
 * XII-PHY-A05 — what is on the bench, and what a student's notebook comes to. Pure.
 *
 * The student takes the G and k of their galvanometer (from A04), works out what the conversion asks for, makes it (a length of wire on the shunt board for an ammeter, the dials of
 * a box for a voltmeter), puts it in a test circuit beside a standard meter and compares the two at a number of points. The bench is the circuit kit's: nothing here decides what the
 * converted meter will read — the solved circuit does.
 */
import { GALV_PARTS, DIVS } from '../../../../../shared/galv/galvKit.js';

export const CFG = {
  code: 'XII-PHY-A05',
  title: 'Galvanometer into ammeter / voltmeter',
  subtitle: 'The shunt or the series resistance for a range you choose, checked against a standard meter',
  camera: { position: [0, 6.4, 5.9], fov: 41, target: [0, 0, 0.05], min: 2.6, max: 13, polar: [0.25, 1.4] },
  leadR: 0.003,                                      // Ω: heavy leads, as an ammeter circuit has — a shunt is a fraction of an ohm
};

/** The spools of shunt wire on the shelf: what the label says per metre (nominal), and what the wire really is (a little different). */
const area = (d) => (Math.PI * d * d) / 4;
const spool = (id, name, rhoNom, alpha, dmm, factor, colour, extra) => {
  const d = dmm * 1e-3;
  return { id, label: name, perM: rhoNom / area(d), rho: rhoNom * factor, alpha, d, h: 15, eps: 0.3, colour, tag: `${name} · ${(rhoNom / area(d)).toFixed(3)} Ω/m`, ...extra };
};
export const SPOOLS = {
  m122: spool('m122', 'Manganin 1.22 mm', 4.4e-7, 1e-5, 1.219, 1.012, '#b08968', { rhoM: 8400, cp: 410 }),
  m091: spool('m091', 'Manganin 0.91 mm', 4.4e-7, 1e-5, 0.914, 0.981, '#a07a5a', { rhoM: 8400, cp: 410 }),
  c046: spool('c046', 'Copper 0.46 mm', 1.72e-8, 3.9e-3, 0.457, 1.008, '#c9743a', { rhoM: 8960, cp: 385 }),
};
export const SPOOL_IDS = Object.keys(SPOOLS);

/** The ranges that can be asked for. The first of each is one that cannot be made: it is less than the galvanometer itself already gives. */
export const AM_RANGES = [0.0005, 0.5, 1];
export const VM_RANGES = [0.03, 2, 3];
export const rangesOf = (mode) => (mode === 'ammeter' ? AM_RANGES : VM_RANGES);
export const unitOf = (mode) => (mode === 'ammeter' ? 'A' : 'V');

/** What a careful half-deflection run (A04) gives for each galvanometer on the shelf — the sliders start here; the student sets them to their own. */
export const NOTEBOOK_START = [{ G: 60.1, k: 25.0 }, { G: 117.9, k: 19.4 }, { G: 34.1, k: 48.1 }];

export const DEFS = [
  { ...GALV_PARTS.cell, at: [-2.15, -0.85] },
  { ...GALV_PARTS.k1, at: [-1.45, -0.9] },
  { id: 'pr', kind: 'coil', name: 'Protective resistor', tag: '2 Ω', at: [-0.6, -0.9], R: 2, colour: '#7b8f4e' },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [0.65, -0.95], R: 10, rating: 2, x0: 1, contact: 0.05 },
  { id: 'sa', kind: 'ammeter', name: 'Standard ammeter', at: [1.85, -0.8], ranges: [{ fs: 1, div: 50, r: 0.1 }, { fs: 0.5, div: 50, r: 0.2 }] },
  { id: 'sv', kind: 'voltmeter', name: 'Standard voltmeter', at: [-2.05, 0.8], rPerV: 1000, ranges: [{ fs: 3, div: 30 }] },
  { ...GALV_PARTS.g, at: [-1.3, 0.8] },
  { ...GALV_PARTS.rb, at: [-0.1, 0.95] },
  { id: 'sw', kind: 'shuntwire', name: 'Shunt board', at: [1.45, 0.95], spools: SPOOLS, contact: 0.004, link: 0.002, maxCm: 50 },
];

/** The sheet's arithmetic, from the student's own G and k: the current for full scale, the shunt for an ammeter, the series resistance for a voltmeter, and the finished meter's resistance. */
export function plan({ mode, target, G, kuA }) {
  const Ig = (kuA * 1e-6) * DIVS;
  if (mode === 'ammeter') {
    const S = (Ig * G) / (target - Ig); const ok = target > Ig;                // below Ig the formula gives a negative shunt: nothing can be made
    return { Ig, need: S, ok, Rmeter: ok ? (G * S) / (G + S) : NaN, what: 'shunt S' };
  }
  const R = target / Ig - G;
  return { Ig, need: R, ok: R > 0, Rmeter: R > 0 ? R + G : NaN, what: 'series resistance R' };
}

/** Is the galvanometer wired as an ammeter (the shunt board across its terminals) or as a voltmeter (the box in series, the other end of the box free), from the leads alone? */
export function convertedAs(leads) {
  const up = new Map(); const find = (a) => { if (!up.has(a)) up.set(a, a); let r = a; while (up.get(r) !== r) r = up.get(r); up.set(a, r); return r; };
  for (const l of leads) { const x = find(l.a); const y = find(l.b); if (x !== y) up.set(x, y); }
  const P = find('g.+'); const M = find('g.-'); if (P === M) return null;
  const across = (a, b) => (find(a) === P && find(b) === M) || (find(a) === M && find(b) === P);
  if (across('sw.A', 'sw.B')) return 'ammeter';
  const ends = ['rb.A', 'rb.B'].map(find);
  if (ends.some((e) => e === P || e === M) && !ends.every((e) => e === P || e === M)) return 'voltmeter';
  return null;
}

/* ── What a notebook comes to ──────────────────────────────────────────────────────────────── */
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
export const EMPTY_CONV = { groups: [], used: 0, best: null, flags: [], series: [], zero: { g: NaN, std: NaN } };

const SETUP = (r) => r.setup;
export function analyseConversion(nb, ctx) {
  const flags = []; const { mode, target, gal } = ctx;
  const mine = nb.rows.filter((r) => r.mode === mode && r.target === target && r.gal === gal);
  const elsewhere = nb.rows.length - mine.length;
  if (elsewhere) flags.push(`${elsewhere} row${elsewhere === 1 ? ' was' : 's were'} taken for another galvanometer, kind of meter or range, and ${elsewhere === 1 ? 'is' : 'are'} not shown here.`);
  const meter = mode === 'ammeter' ? 'sa' : 'sv';
  const zg = nb.zeroRows.filter((z) => z.meter === 'g' && z.gal === gal && !z.current); const zs = nb.zeroRows.filter((z) => z.meter === meter && !z.current);
  const zG = zg.length ? mean(zg.map((z) => z.div)) : 0; const zS = zs.length ? mean(zs.map((z) => z.value)) : 0;
  const good = mine.filter((r) => r.ok); const bad = mine.filter((r) => !r.ok);
  if (bad.length) flags.push(`${bad.length} row${bad.length === 1 ? ' was' : 's were'} left out: ${[...new Set(bad.flatMap((r) => r.note.split('; ')).filter(Boolean))].slice(0, 3).join(', ') || 'not a reading'}.`);
  const byS = new Map();
  for (const r of good) {
    const std = r.std - zS; const conv = (r.g - zG) * (target / DIVS);
    if (!byS.has(SETUP(r))) byS.set(SETUP(r), { setup: SETUP(r), label: r.setupLabel, rows: [] });
    byS.get(SETUP(r)).rows.push({ n: r.n, std, conv, diff: conv - std, rel: std > 0 ? (conv - std) / std : NaN });
  }
  const groups = [...byS.values()].map((g) => {
    const xs = g.rows.map((r) => r.std); const sxx = xs.reduce((a, x) => a + x * x, 0); const sxy = g.rows.reduce((a, r) => a + r.std * r.conv, 0);
    const slope = sxx > 0 ? sxy / sxx : NaN; const maxDev = Math.max(...g.rows.map((r) => Math.abs(r.diff)));
    return { ...g, slope, pct: (slope - 1) * 100, maxDevPct: (maxDev / target) * 100, span: Math.max(...xs) / target, last: Math.max(...g.rows.map((r) => r.n)) };
  }).sort((a, b) => a.last - b.last);
  const best = groups.length ? groups[groups.length - 1] : null;
  if (best && best.rows.length < 3) flags.push('Fewer than three points for the latest set-up: compare at several places along the range.');
  if (best && best.rows.length >= 3 && best.span < 0.6) flags.push(`The standard meter only went up to ${(best.span * 100).toFixed(0)} % of the range: compare right up to the top of the scale as well.`);
  if (best && Math.abs(best.pct) > 4 && best.rows.length >= 2) {
    const dir = best.pct > 0 ? 'high' : 'low';
    flags.push(mode === 'ammeter'
      ? `The converted ammeter reads ${Math.abs(best.pct).toFixed(1)} % ${dir} against the standard, at every point: the shunt branch is ${best.pct > 0 ? 'larger' : 'smaller'} than the shunt you meant it to be (the leads and the clamps are in it), or G and k were off. ${best.pct > 0 ? 'Shorten' : 'Lengthen'} the wire a little and compare again.`
      : `The converted voltmeter reads ${Math.abs(best.pct).toFixed(1)} % ${dir} against the standard, at every point: the resistance in series is ${best.pct > 0 ? 'smaller' : 'larger'} than the one that gives the range (G and k carry straight through). Turn the box a little ${best.pct > 0 ? 'up' : 'down'} and compare again.`);
  }
  if (good.length && !zs.length) flags.push(`The zero of the standard ${mode === 'ammeter' ? 'ammeter' : 'voltmeter'} was not noted with the key out.`);
  if (good.length && !zg.length) flags.push('The rest of the galvanometer needle was not noted with the key out.');
  if (nb.zeroRows.some((z) => z.current)) flags.push('A “zero” was read with current flowing: it is not the zero.');
  const series = groups.slice(-3).map((g) => ({ name: g.label, points: g.rows.map((r) => [r.std, r.conv]), line: [[0, 0], [Math.max(...g.rows.map((r) => r.std)) * 1.05, g.slope * Math.max(...g.rows.map((r) => r.std)) * 1.05]] }));
  return { groups, used: good.length, best, flags, series, zero: { g: zg.length ? zG : NaN, std: zs.length ? zS : NaN } };
}
