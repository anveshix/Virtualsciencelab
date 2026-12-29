/**
 * XI-PHY-B02 — the notebook of "force constant of a helical spring". Pure: no React, no store. `analyseSpring` is what the student's own readings come to: each row is a reading of the
 * pointer against a vertical scale with so many slotted weights on the hanger, the extension is the reading less the zero reading, the load is the marked mass times g, and the slope of
 * load against extension is the force constant. It finds where the graph stops being straight (the elastic limit), what the after-effect and a permanent set did to the readings taken on the
 * way back, and says what in the readings themselves could have spoiled them — a zero not read, an eye in another place, a pointer still swinging or still creeping, a hanger not counted, a
 * load past the limit — and, only after `reveal`, what the spring really was: its force constant, where its wire yields, and how far each reading stood from where the pointer finally came
 * to rest. What the bench really did travels with each row under `hidden`.
 */
import { linearFit } from '../../../../../shared/numerics.js';
import { mean, f } from '../../../../../shared/pendulum/notebook.js';
import { G, N_WEIGHTS, WEIGHT_KG } from './spring.js';

export const CFG = {
  code: 'XI-PHY-B02',
  title: 'Force constant of a helical spring',
  subtitle: 'CBSE Class XI · Mechanical properties of solids · load against extension: Hooke’s law, the force constant from the slope, and the elastic limit',
  camera: { position: [0.42, 0.74, 2.3], fov: 38, target: [0.04, 0.6, 0], min: 0.8, max: 5, polar: [0.5, 1.75] },
};
/** The sheet asks for at least this many loads. */
export const MIN_LOADS = 5;
/** A point that stands this far (mm) beyond the straight line through the ones before it has left the line. */
export const TOL_MM = 3;
/** A pointer swinging, or creeping, by more than this (mm) is not at rest for a reading to the millimetre. */
export const MOVING_MM = 1;
/** With every weight off, a pointer this far (mm) from where it began has not come back. */
export const RETURN_MM = 1.5;
/** Below this extension (m) a millimetre of the scale is more than 2.5 % of it. */
export const SMALL_M = 0.04;
export const WEIGHT_G = WEIGHT_KG * 1000;
export const MAX_G = N_WEIGHTS * WEIGHT_G;

export const EMPTY = {
  empty: true, table: [], rows: [], fit: null, k: NaN, sek: NaN, icpt: NaN, seIcpt: NaN, k0: NaN, flags: [], lines: [], series: [], truth: null, nLin: 0, limitG: NaN, kAll: NaN, afterMm: NaN, retMm: NaN,
};

/** Where the graph stops being straight: the number of points, taken in order of load, that lie on one line before one stands `TOL_MM` beyond it (and the next stays there). */
export function straightPart(pts) {
  const n = pts.length; if (n < MIN_LOADS) return { n, broke: false, dev: NaN };
  for (let m = 4; m < n; m += 1) {
    const ft = linearFit(pts.slice(0, m).map((p) => [p.x, p.F]));
    if (!(ft.slope > 0)) continue;
    const dev = (i) => (pts[i].x - (pts[i].F - ft.intercept) / ft.slope) * 1000;
    if (dev(m) > TOL_MM && (m === n - 1 || dev(m + 1) > TOL_MM)) return { n: m, broke: true, dev: dev(m) };
  }
  return { n, broke: false, dev: NaN };
}

const DIR = { start: 'zero', up: 'loading', down: 'unloading' };
const SENSE = { true: 'a weight that hangs on the spring and was not counted: the hanger', false: 'an initial tension in the spring' };

export function analyseSpring({ rows }, { revealed = false } = {}) {
  if (!rows.length) return EMPTY;
  const flags = []; const add = (key, tone, text) => flags.push({ key, tone, text });
  const list = (a) => a.map((r) => r.n).join(', ');
  const per = rows.map((r) => ({ ...r, cm: r.reading * 100, F: (r.loadG / 1000) * G }));
  const going = (dir) => per.filter((r) => r.dir === dir);                                // 'start' (before any load), 'up' (loading) or 'down' (unloading)
  const zeroOn = going('start').filter((r) => r.loadG === 0 && r.hanger);
  const zeroAny = going('start').filter((r) => r.loadG === 0);
  const zeroRows = zeroOn.length ? zeroOn : zeroAny;
  const up = going('up').filter((r) => r.loadG > 0).sort((a, b) => a.loadG - b.loadG || a.n - b.n);
  const down = going('down');
  let z = zeroRows.length ? mean(zeroRows.map((r) => r.cm)) : NaN; let base = 0; let ref = null;
  if (!zeroRows.length && up.length) { ref = up[0]; z = ref.cm; base = ref.loadG; }
  const zeroY = zeroRows.length ? mean(zeroRows.map((r) => r.hidden.yRel)) : ref ? ref.hidden.yRel : NaN;
  for (const r of per) { r.x = (r.cm - z) / 100; r.Fx = ((r.loadG - base) / 1000) * G; r.xcm = r.x * 100; }
  const pts = up.filter((r) => r !== ref).map((r) => ({ F: r.Fx, x: r.x, r }));
  const distinct = new Set(pts.map((p) => p.r.loadG)).size;

  const st = straightPart(pts); const lin = pts.slice(0, st.n);
  const fit = lin.length >= 3 && new Set(lin.map((p) => p.r.loadG)).size >= 3 ? linearFit(lin.map((p) => [p.x, p.F])) : null;
  const k = fit ? fit.slope : NaN; const sek = fit && Number.isFinite(fit.seSlope) ? fit.seSlope : NaN;
  const icpt = fit ? fit.intercept : NaN; const seIcpt = fit && Number.isFinite(fit.seIntercept) ? fit.seIntercept : NaN;
  const all = pts.length >= 3 && new Set(pts.map((p) => p.r.loadG)).size >= 3 ? linearFit(pts.map((p) => [p.x, p.F])) : null;
  const k0 = lin.length >= 2 ? lin.reduce((s, p) => s + p.F * p.x, 0) / lin.reduce((s, p) => s + p.x * p.x, 0) : NaN;
  const limitG = st.broke ? lin.at(-1).r.loadG : NaN;
  const beyond = new Set(st.broke ? pts.slice(st.n).map((p) => p.r.n) : []);

  /* the way back: unloading readings against loading ones at the same load, and where the pointer came to with every weight off */
  const pairs = down.filter((r) => r.loadG > 0).map((r) => { const ups = up.filter((u) => u.loadG === r.loadG); return ups.length ? (r.x - mean(ups.map((u) => u.x))) * 1000 : NaN; }).filter(Number.isFinite);
  const afterMm = pairs.length ? mean(pairs) : NaN;
  const back = down.filter((r) => r.loadG === 0).sort((a, b) => a.n - b.n).at(-1);
  const retMm = back && Number.isFinite(z) ? (back.cm - z) * 10 : NaN;

  /* what in the readings themselves could have spoiled them */
  if (!zeroRows.length && up.length) add('no-zero', 'warn', 'There is no zero reading, with the hanger alone, before the loads. The extensions are measured from your lightest load instead, and the line is drawn through the differences.');
  if (distinct && distinct < MIN_LOADS) add('few', 'info', `Only ${distinct} different load${distinct === 1 ? '' : 's'} on the way up: the sheet asks for at least ${MIN_LOADS}, in steps of ${WEIGHT_G} g.`);
  if (st.broke) add('limit', 'warn', `The graph bends after ${limitG} g (rows ${list(pts.slice(st.n).map((p) => p.r))} stand off the line by ${f(st.dev, 0)} mm and more): the spring was loaded past its elastic limit. Only the straight part gives the force constant, and the spring may not come back.`);
  if (Number.isFinite(retMm) && retMm > RETURN_MM) add('set', 'warn', `With every weight off the pointer stands ${f(retMm, 1)} mm below where it began. If it is still creeping back (the elastic after-effect) it will arrive in a few minutes; if it does not, the spring has been stretched for good.`);
  const moving = per.filter((r) => r.hidden.amp > MOVING_MM);
  if (moving.length) add('moving', 'warn', `Row${moving.length > 1 ? 's' : ''} ${list(moving)}: the pointer was still swinging by more than a millimetre when it was read. A reading then is wherever the pointer happened to be: wait until it is still, or steady the weights.`);
  const creeping = per.filter((r) => r.hidden.creep > MOVING_MM && !(r.hidden.amp > MOVING_MM));
  if (creeping.length) add('creep', 'info', `Row${creeping.length > 1 ? 's' : ''} ${list(creeping)}: the pointer had stopped swinging but was still creeping to its place (the elastic after-effect), by more than a millimetre. Read it when it has stopped; a heavier load takes longer.`);
  const mark = zeroRows.length ? zeroRows[0].eye : null; const eyes = new Set(per.map((r) => r.eye));
  if (eyes.size > 1) {
    const odd = mark ? per.filter((r) => r.eye !== mark) : per.filter((r) => r.eye !== [...eyes][0]);
    add('eye', 'warn', `Your eye was not in the same place for every reading (rows ${list(odd)} differ). The tip stands off the scale: from above it reads high, from below low, by about 1.5 mm. Read from one place and the shift cancels in every extension.`);
  }
  if (zeroRows.length && !zeroOn.length) add('hanger', 'warn', 'The zero reading was taken without the hanger. Every extension then includes the stretch the hanger’s own weight makes, and the line cuts the load axis below zero; its slope is still k, a line forced through the origin is not.');
  const maxX = Math.max(0, ...pts.map((p) => p.x));
  if (pts.length >= 3 && maxX < SMALL_M) add('small', 'info', `The largest extension is only ${f(maxX * 100, 1)} cm, so a millimetre of the scale is ${f(100 * 0.001 / maxX, 1)} % of it. Use all the weights.`);
  const noZeroSlack = Number.isFinite(icpt) && Math.abs(icpt) > Math.max(2.5 * (Number.isFinite(seIcpt) ? seIcpt : 0), 0.03);
  if (fit && noZeroSlack) add('intercept', 'info', `The line cuts the load axis at ${f(icpt, 2)} N (${f((icpt / G) * 1000, 0)} g), not at zero. ${icpt < 0 ? 'Below zero means' : 'Above zero means'} ${SENSE[icpt < 0]}.`);

  const lines = [];
  if (fit) {
    lines.push({ key: 'k', hero: true, text: `k = ${f(k, 2)}${Number.isFinite(sek) ? ` ± ${f(sek, 2)}` : ''} N m⁻¹ from the slope of load against extension${st.broke ? `, the straight part (up to ${limitG} g)` : ''}` });
    if (st.broke && all) lines.push({ key: 'kall', text: `through all ${pts.length} points the slope would be ${f(all.slope, 2)} N m⁻¹ (the bend pulls it down)` });
    lines.push({ key: 'icpt', text: `line cuts the load axis at ${f(icpt, 3)}${Number.isFinite(seIcpt) ? ` ± ${f(seIcpt, 3)}` : ''} N` });
    lines.push({ key: 'r2', text: `r² = ${f(fit.r2, 4)} over ${lin.length} loads` });
    if (noZeroSlack && Number.isFinite(k0)) lines.push({ key: 'ko', text: `forced through the origin the line gives ${f(k0, 2)} N m⁻¹: not the slope` });
  }
  if (Number.isFinite(afterMm)) lines.push({ key: 'after', text: `on the way back the pointer stands ${f(afterMm, 1)} mm ${afterMm >= 0 ? 'below' : 'above'} where it stood going up, at the same load (mean of ${pairs.length})` });
  if (Number.isFinite(retMm)) lines.push({ key: 'set', text: `every weight off: the pointer is ${f(Math.abs(retMm), 1)} mm ${retMm >= 0 ? 'below' : 'above'} its first zero` });

  /* the table, from what was written down */
  const table = per.map((r) => {
    const notes = [];
    if (beyond.has(r.n)) notes.push('off the line');
    if (!r.hanger) notes.push('hanger off');
    if (mark && r.eye !== mark) notes.push(`eye ${r.eye}`);
    return {
      id: r.id, n: r.n, m: r.loadG, F: f(r.F, 3), wait: Math.round(r.wait), dir: DIR[r.dir], r: f(r.cm, 2), x: Number.isFinite(r.xcm) ? f(r.xcm, 2) : '–', xm: Number.isFinite(r.x) ? f(r.x, 4) : '–', note: notes.join('; '),
    };
  });

  /* the graph */
  const onLine = lin.map((p) => [p.x, p.F]); const off = pts.slice(st.n).map((p) => [p.x, p.F]);
  const back2 = down.filter((r) => r.loadG > 0 && Number.isFinite(r.x)).map((r) => [r.x, r.F]);
  const xEnd = Math.max(0.001, ...pts.map((p) => p.x), ...back2.map((p) => p[0]));
  const series = [
    { name: 'loading, on the line', points: onLine, colour: '#38bdf8' },
    ...(off.length ? [{ name: 'loading, past the straight part', points: off, colour: '#f87171' }] : []),
    ...(back2.length ? [{ name: 'unloading', points: back2, colour: '#fbbf24' }] : []),
    ...(fit ? [{ name: 'the line through the straight part', points: [], colour: '#a78bfa', line: [[0, icpt], [xEnd, icpt + k * xEnd]] }] : []),
  ];

  return {
    empty: false, table, rows: per, fit, k, sek, icpt, seIcpt, k0, flags, lines, series, nLin: lin.length, limitG, kAll: all ? all.slope : NaN, afterMm, retMm,
    truth: revealed ? truthOf(per, lin, zeroY) : null,
  };
}

/** What the spring really was, and what each reading really measured. `zeroY`: where the pointer finally came to rest at the zero reading (m). */
function truthOf(per, lin, zeroY) {
  const hid = per[0].hidden; const P = hid.P;
  const rows = per.map((r) => {
    const h = r.hidden; const notes = [];
    if (h.amp > 0.5) notes.push(`pointer still swinging by ±${f(h.amp, 1)} mm`);
    if (h.creep > 0.5) notes.push(`${f(h.creep, 1)} mm of creep still to come`);
    if (h.shift !== 0) notes.push(`parallax ${h.shift > 0 ? '+' : '−'}${f(Math.abs(h.shift), 1)} mm (eye ${r.eye})`);
    if (!r.hanger) notes.push('hanger off');
    if (h.yp * 1000 > 0.5) notes.push(`permanent set ${f(h.yp * 1000, 1)} mm`);
    return { n: r.n, dev: h.dev, notes };
  });
  const marked = lin.length >= 3 && Number.isFinite(zeroY) ? linearFit(lin.map((p) => [p.r.hidden.yRel - zeroY, p.F])) : null;
  return {
    k1: P.k1, kInst: P.k1 + P.k2, dk: P.dk, tau: P.tau, Fy: P.Fy0, yieldG: (P.Fy0 / G - hid.hanger) * 1000, ms: P.ms * 1000, hanger: hid.hanger * 1000,
    yp: per.at(-1).hidden.yp * 1000, kMarked: marked ? marked.slope : NaN, rows, weights: hid.w.map((w) => w * 1000),
  };
}
