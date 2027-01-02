/**
 * XII-PHY-ACT-A5 — what is on the bench, and what a notebook of readings comes to. Pure.
 *
 * The bench is the circuit kit's (shared/circuit): a battery of two dry cells, a plug key, a rheostat, an ammeter, a voltmeter, and a metre of wire on a board beside a metre scale with
 * its jockey (the kit's `potwire`). The circuit of the sheet is  battery → key → rheostat (one end and the slider) → [ammeter] → the whole wire → battery, with the voltmeter between the
 * end terminal and the jockey. Nothing here says what the gradient is: the kit solves whatever is wired, and the notebook is read back as a student's own.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { nets } from '../../../../../shared/circuit/diagram.js';
import { mean, lcOf } from '../../../../../shared/circuit/meterKit.js';

export const CFG = {
  code: 'XII-PHY-ACT-A5',
  title: 'Potential drop along a wire',
  subtitle: 'A steady current in a uniform wire: tap off a length with the jockey, read V, and the slope of V against l is the potential gradient',
  camera: { position: [0.1, 4.7, 5.2], fov: 42, target: [0.05, 0, 0.15], min: 2.4, max: 11, polar: [0.25, 1.4] },
};

/** The wires on the shelf. `rho`, `d` are what the wire really is; `rhoTable` and `dMarked` are what the tables and the spool say. */
const wire = (o) => ({ h: 10, eps: 0.3, rhoM: 8900, cp: 390, ...o });
export const WIRES = {
  c23: wire({ id: 'c23', label: 'constantan, 0.61 mm', short: 'Con 0.61', rho: 4.93e-7, rhoTable: 4.9e-7, alpha: 1e-5, d: 0.612e-3, dMarked: 0.61e-3, rating: 0.9, colour: '#c58a5a' }),
  c20: wire({ id: 'c20', label: 'constantan, 0.91 mm', short: 'Con 0.91', rho: 4.88e-7, rhoTable: 4.9e-7, alpha: 1e-5, d: 0.916e-3, dMarked: 0.91e-3, rating: 1.7, colour: '#d0996c' }),
  n23: wire({ id: 'n23', label: 'nichrome, 0.61 mm', short: 'Nic 0.61', rho: 1.09e-6, rhoTable: 1.1e-6, alpha: 2e-4, d: 0.610e-3, dMarked: 0.61e-3, rating: 0.7, colour: '#8d949e' }),
};
/** What the tables and the spool's label make the wire's resistance per metre: ρ / A. */
export const perMetre = (w) => w.rhoTable / (Math.PI * (w.dMarked / 2) ** 2);

export const DEFS = [
  { id: 'cell', kind: 'cell', name: 'Battery, two dry cells', label: 'DRIVER', at: [-1.75, -1.2], e: 3.0, r: 0.6, Q: 2400 },
  { id: 'key', kind: 'plugkey', name: 'Plug key', at: [-0.6, -1.15], contact: 0.02 },
  { id: 'rh', kind: 'rheostat', name: 'Rheostat', at: [0.95, -1.2], R: 30, rating: 1.5, x0: 1, contact: 0.05 },
  { id: 'pw', kind: 'potwire', name: 'Potentiometer wire', at: [0.1, 0.0], span: 1.2, L: 1, endA: 0.05, endB: 0.03, contact: 0.15, uneven: 0.004, scaleZero: 0.1, wires: WIRES },
  { id: 'am', kind: 'ammeter', name: 'Ammeter', at: [-1.45, 1.3], ranges: [{ fs: 0.2, div: 40, r: 1.2 }, { fs: 1, div: 50, r: 0.3 }] },
  { id: 'vm', kind: 'voltmeter', name: 'Voltmeter', at: [-0.4, 1.3], rPerV: 1000, ranges: [{ fs: 1, div: 50 }, { fs: 3, div: 30 }, { fs: 10, div: 50 }] },
];
export const PW = DEFS[3]; export const AM = DEFS[4]; export const VM = DEFS[5];
export { lcOf };

/** The loop of the sheet (the ammeter is for checking that the current is steady), and the voltmeter's two leads. */
export const LOOP = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'pw.A'], ['pw.B', 'cell.-']];
export const METER = [['vm.+', 'pw.A'], ['vm.-', 'pw.J']];

/** Which end terminal the voltmeter is on, and whether its red terminal is on that end ('end') or on the jockey: null when it is not between an end of the wire and the jockey. */
export function voltmeterEnds(leads) {
  const n = nets(leads.map((l) => [l.a, l.b]));
  for (const [end, post] of [['A', 'pw.A'], ['B', 'pw.B']]) {
    if (n.same('vm.+', post) && n.same('vm.-', 'pw.J')) return { end, plus: 'end' };
    if (n.same('vm.-', post) && n.same('vm.+', 'pw.J')) return { end, plus: 'jockey' };
  }
  return null;
}
/** The length tapped off, in cm: the jockey's place on the board scale measured from the end terminal the voltmeter is on. */
export const tapped = (end, pos) => (end === 'A' ? pos : 100 - pos);

/* ── What the notebook comes to ─────────────────────────────────────────────────────────────────── */
export const EMPTY_ANALYSIS = { n: 0, used: 0, left: 0, main: null, byWire: [], flags: [], series: [] };

function wireResult(which, pts) {
  const w = WIRES[which]; const f = pts.length >= 2 ? linearFit(pts.map((p) => [p.l / 100, p.V])) : null;
  const Is = pts.map((p) => p.row.I).filter(Number.isFinite); const I = Is.length ? mean(Is) : NaN; const ls = pts.map((p) => p.l);
  return {
    which, label: w.label, n: pts.length, k: f ? f.slope : NaN, dk: f ? f.seSlope : NaN, c: f ? f.intercept : NaN, dc: f ? f.seIntercept : NaN, r2: f ? f.r2 : NaN,
    I, nI: Is.length, dI: Is.length > 1 ? (Math.max(...Is) - Math.min(...Is)) / I : NaN, kPerI: f && Number.isFinite(I) && I > 0 ? f.slope / I : NaN, kTable: perMetre(w),
    span: Math.max(...ls) - Math.min(...ls), lc: lcOf(VM, pts[0].row.rangeV), pts,
  };
}

/** What the student's own notebook comes to: V (with the voltmeter's noted zero taken off) against the length tapped, a line through it for each wire used, and what a careful reader would say about it. */
export function analyse(nb) {
  const rows = nb.rows; const flags = [];
  const zero = (range) => { const z = nb.zeroRows.filter((r) => r.range === range && !r.current); return z.length ? mean(z.map((r) => r.div)) : null; };
  const groups = new Map(); const out = []; let noZero = false; let askew = 0;
  for (const r of rows) {
    if (!r.ok) { out.push(r); continue; }
    const z = zero(r.rangeV); if (z === null) noZero = true;
    if (r.eye !== 'centre') askew += 1;
    const g = groups.get(r.wire) ?? []; g.push({ l: r.l, V: (r.vd - (z ?? 0)) * (r.fsV / VM.ranges[r.rangeV].div), row: r }); groups.set(r.wire, g);
  }
  const byWire = [...groups].map(([which, pts]) => wireResult(which, pts));
  const main = byWire.length ? byWire.reduce((a, b) => (b.n >= a.n ? b : a)) : null;
  const used = byWire.reduce((a, g) => a + g.n, 0);
  const say = (n, one, many) => `${n} reading${n === 1 ? ` ${one}` : `s ${many}`}`;

  if (out.length) flags.push(`${say(out.length, 'was', 'were')} left out: ${[...new Set(out.flatMap((r) => r.note.split('; ')).filter(Boolean))].slice(0, 3).join('; ') || 'not a reading of the p.d. along the wire'}.`);
  if (main) {
    if (main.n < 4) flags.push(`${main.n === 1 ? 'One reading' : `${main.n} readings`} on the ${main.label} wire: the sheet asks for at least four, and suggests seven along the whole wire.`);
    else if (main.span < 50) flags.push(`Your readings cover ${main.span.toFixed(0)} cm of the wire only: bunched together they leave the slope poorly determined. Spread them from near one end to the other.`);
    if (noZero) flags.push('The voltmeter’s zero error was not found on the range you used: note where the needle stands with no p.d. across it (the jockey lifted, say). It is still in your V, and in the intercept.');
    if (nb.zeroRows.some((r) => r.current)) flags.push('A “zero” was noted with a p.d. across the voltmeter: that is not its zero error.');
    if (askew) flags.push(`${say(askew, 'was', 'were')} read with the eye to one side of the needle or the scale: parallax moves a needle by about half a division and the jockey’s index by half a millimetre.`);
    if (main.nI >= 3 && main.dI > 0.03) flags.push(`The ammeter shows the current changing by ${(main.dI * 100).toFixed(0)} % over your readings. The gradient is Iρ/A, so it changed with it, and readings taken at different currents are not on one line. Keep the plug out between readings and leave the rheostat alone during the run.`);
    if (main.n >= 4 && Math.abs(main.c) > Math.max(2 * main.dc, 0.5 * main.lc)) flags.push(`The line cuts the V axis at ${(main.c * 1000).toFixed(0)} mV, not at the origin. With the jockey on the terminal there is no wire between it and the voltmeter’s lead, so what else is in your readings — something between the leads, the voltmeter’s zero, the scale’s zero?`);
    if (main.n >= 5 && main.r2 < 0.995) flags.push(`The points do not lie on one straight line (r² = ${main.r2.toFixed(4)}): look at the ones that sit off it — a scored patch of wire, a reading before the needle stopped, a change of current.`);
  }
  const scraped = rows.filter((r) => /scraped/.test(r.note)).length; if (scraped) flags.push(`${say(scraped, 'was', 'were')} taken on a wire the jockey had been dragged along while pressed: it is scored there and no longer uniform. Lift the jockey, move it, press it for an instant.`);
  const hot = rows.filter((r) => /hot/.test(r.note)).length; if (hot) flags.push(`The wire was warm at ${say(hot, 'taken', 'taken')}: its resistance, and so the current and the gradient, were drifting. Keep the plug out except while a reading is taken.`);
  const small = rows.filter((r) => r.ok && /under a fifth/.test(r.note)).length; if (small) flags.push(`${say(small, 'was', 'were')} on less than a fifth of a voltmeter range that had a smaller one: a needle that short is read to a large fraction of itself. Use the smaller range.`);

  const series = byWire.map((g) => ({ name: g.label, points: g.pts.map((p) => [Number(p.l.toFixed(2)), Number(p.V.toFixed(4))]), line: g.n >= 2 ? [[0, g.c], [100, g.c + g.k]] : undefined }));
  return { n: rows.length, used, left: out.length, main, byWire, flags, series };
}
