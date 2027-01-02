/**
 * verify.mjs — the bridge kit's pure part: which gap a resistance is in and what is in the unknown's gap (from the leads alone), how the scale is read, S from a row,
 * and what a notebook of rows comes to — held to the closed forms a metre bridge obeys. (The physics of the null itself is held in shared/circuit/verify.mjs section 12.)
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { mulberry32 } from '../numerics.js';
import { pointsOf, gapOf, comboBetween, readScale, sOf, boxMarked, analyseBalance, BR, BOX, COILS } from './bridgeKit.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const L = (a, b) => ({ a, b });

/* ── 1 · Which gap, from the leads ──────────────────────────────────────────────────────────── */
{
  const left = [L('box.A', 'br.L2'), L('box.B', 'br.M1'), L('w.A', 'br.M3'), L('w.B', 'br.R1')];
  assert.equal(gapOf(left, 'box'), 'left'); assert.equal(gapOf(left, 'w'), 'right');
  const right = [L('w.A', 'br.L1'), L('w.B', 'br.M2'), L('box.A', 'br.M3'), L('box.B', 'br.R2')];
  assert.equal(gapOf(right, 'w'), 'left', 'either post of a strip is the strip: L1 is the left strip as much as L2'); assert.equal(gapOf(right, 'box'), 'right');
  assert.equal(gapOf([L('box.A', 'br.L2')], 'box'), null, 'one lead is not a gap'); assert.equal(gapOf([L('box.A', 'br.L2'), L('box.B', 'br.L1')], 'box'), null, 'both ends on one strip: shorted, in no gap');
  assert.equal(gapOf([L('box.A', 'br.L2'), L('box.B', 'br.R1')], 'box'), null, 'across the whole wire is not a gap either');
  assert.equal(gapOf([L('box.A', 'w.A'), L('w.A', 'br.M3'), L('box.B', 'br.L1')], 'box'), 'left', 'a chain of leads through a post (two leads to one post) still joins the strip');
  assert.equal(gapOf([L('box.A', 'w.A'), L('w.B', 'br.M3'), L('box.B', 'br.L1')], 'box'), null, 'but a coil between the box and the strip is a resistor, not a wire: the box is not in the gap');
  const P = pointsOf(left); assert.ok(P.L !== P.M && P.M !== P.R && P.L !== P.R, 'the three strips are three conductors');
  ok.push('gaps: the box and the unknown are found in the left or right gap from the leads alone — either post of a strip is the strip, a chain of leads through a shared post still joins it, a coil in between does not, one lead or both ends on one strip or across the whole wire is no gap');
}

/* ── 2 · What is in the unknown's gap ──────────────────────────────────────────────────────── */
{
  const base = [L('box.A', 'br.L2'), L('box.B', 'br.M1')];
  const only = [...base, L('ca.A', 'br.M3'), L('ca.B', 'br.R1')]; assert.equal(comboBetween(only, ['ca', 'cb'], 'M', 'R'), 'only:ca', 'one coil across the gap');
  const series = [...base, L('ca.A', 'br.M3'), L('ca.B', 'cb.A'), L('cb.B', 'br.R1')]; assert.equal(comboBetween(series, ['ca', 'cb'], 'M', 'R'), 'series');
  const par = [...base, L('ca.A', 'br.M3'), L('cb.A', 'br.M3'), L('ca.B', 'br.R1'), L('cb.B', 'br.R1')]; assert.equal(comboBetween(par, ['ca', 'cb'], 'M', 'R'), 'parallel');
  const par2 = [...base, L('ca.A', 'br.M3'), L('ca.A', 'cb.A'), L('ca.B', 'br.R1'), L('ca.B', 'cb.B')]; assert.equal(comboBetween(par2, ['ca', 'cb'], 'M', 'R'), 'parallel', 'the second coil hung from the first’s posts is the same circuit');
  const broken = [...base, L('ca.A', 'br.M3'), L('cb.B', 'br.R1')]; assert.equal(comboBetween(broken, ['ca', 'cb'], 'M', 'R'), null, 'two coils with no lead between them are not a combination');
  const shorted = [...base, L('ca.A', 'br.M3'), L('ca.B', 'br.R1'), L('ca.A', 'ca.B')]; assert.equal(comboBetween(shorted, ['ca', 'cb'], 'M', 'R'), null, 'a lead across the coil joins the two strips: the gap is short-circuited and nothing stands in it');
  const half = [...base, L('ca.A', 'br.M3'), L('ca.B', 'cb.A')]; assert.equal(comboBetween(half, ['ca', 'cb'], 'M', 'R'), null, 'a chain that stops short of the far strip is nothing');
  ok.push('combinations: one coil across the gap, two in series (a lead between them), two in parallel (both ends to both strips, or the second hung from the first’s posts); a broken chain is nothing');
}

/* ── 3 · The scale, S, and the box ─────────────────────────────────────────────────────────── */
{
  const rng = mulberry32(5); const m = (eye) => { let t = 0; const ls = []; for (let i = 0; i < 400; i += 1) { const v = readScale(BR, 0.5, eye, rng); ls.push(v); t += v; } return [t / 400, ls]; };
  const [c, ls] = m('centre'); const [lft] = m('left'); const [rgt] = m('right');
  near(c, 50 + BR.scaleZero, 0.01, 'straight on, the mean of the readings is the jockey’s place plus the scale’s own error');
  near(rgt - lft, 0.1, 0.02, 'an eye to the right and to the left read the index 0.1 cm apart (±0.05)'); assert.ok(ls.every((v) => Math.abs(Math.round(v * 20) / 20 - v) < 1e-9), 'every reading is a multiple of 0.05 cm');
  const sd = Math.sqrt(ls.reduce((a, v) => a + (v - c) ** 2, 0) / ls.length); assert.ok(sd > 0.02 && sd < 0.06, `and they scatter by a few hundredths (${sd.toFixed(3)} cm)`);
  near(sOf('left', 6, 50), 6, 1e-12, 'S = R (100 − l) / l: at 50 cm S = R'); near(sOf('right', 6, 50), 6, 1e-12, 'the same with the unknown on the left'); near(sOf('left', 6, 40), 9, 1e-12, 'a null at 40 cm with the box on the left: S = 1.5 R');
  assert.ok(Number.isNaN(sOf(null, 6, 50)), 'no gap, no S');
  const plugs = [true, true, true, true, true, true, true, true]; assert.equal(boxMarked(BOX, plugs), 0, 'every plug in: nothing marked');
  plugs[3] = false; plugs[7] = false; assert.equal(boxMarked(BOX, plugs), COILS[3] + COILS[7], 'a plug out puts its coil in: 5 + 50 = 55 Ω marked');
  ok.push('the scale and S: a reading is the true place plus the scale’s own error, ±0.05 cm with the eye, a multiple of 0.05 cm, scattering by a few hundredths; S = R (100 − l) / l either way round; the box is marked with the coils whose plugs are out');
}

/* ── 4 · What a notebook comes to ─────────────────────────────────────────────────────────── */
{
  const row = (gap, R, S, extra = {}) => { const l = gap === 'left' ? (100 * R) / (R + S) : (100 * S) / (R + S); return { gap, R, l, S: sOf(gap, R, l), ok: true, prot: false, note: '', warm: false, ...extra }; };
  const rowsL = [4, 5, 6, 7, 8].map((R) => row('left', R, 6.2)); const rowsR = [4, 5, 6, 7, 8].map((R) => row('right', R, 5.8));
  const a = analyseBalance([...rowsL, ...rowsR]);
  near(a.SL, 6.2, 1e-9, 'SL is the mean of S over the rows with the box on the left'); near(a.SR, 5.8, 1e-9, 'SR is the mean over the rows with it on the right');
  near(a.S, 6.0, 1e-9, 'S is their mean once both arrangements are in'); assert.ok(a.byInterchange && a.flags.length === 0, `a clean notebook has nothing flagged (${a.flags.join(' | ')})`);
  near(a.ends, 0.2, 1e-9, 'half their difference is the end correction'); near(a.slope, 6.2, 1e-6, 'R against l/(100 − l) is a line of slope S for the box on the left'); near(a.intercept, 0, 1e-6, 'through the origin when nothing is added to R');
  const one = analyseBalance(rowsL); assert.ok(!one.byInterchange && one.flags.some((f) => /interchange/i.test(f)), 'one arrangement alone: the end corrections are still in, and the notebook says so'); near(one.S, 6.2, 1e-9, 'S is that arrangement’s mean');
  const near1 = analyseBalance([row('left', 1.5, 6.2), ...rowsL.slice(1)]); assert.ok(near1.flags.some((f) => /30 cm/.test(f)), 'a null nearer an end than 30 cm is flagged');
  const prot = analyseBalance([row('left', 6, 6.2, { prot: true }), ...rowsL.slice(1)]); assert.ok(prot.flags.some((f) => /protective resistance/.test(f)), 'a row with the protective resistance in is flagged');
  const hot = analyseBalance([row('left', 6, 6.2, { warm: true, note: 'bridge wire hot' }), ...rowsL.slice(1)]); assert.ok(hot.flags.some((f) => /hot/.test(f)), 'a row with the wire hot is flagged');
  const scr = analyseBalance([row('left', 6, 6.2, { note: 'jockey dragged while pressed 2×: wire scraped' }), ...rowsL.slice(1)]); assert.ok(scr.flags.some((f) => /scraped/.test(f)), 'a scraped wire is flagged');
  const loose = analyseBalance([...rowsL.slice(0, 4), row('left', 8, 6.9)]); assert.ok(loose.flags.some((f) => /scatter/.test(f)), 'scattering readings of S are flagged');
  const bad = analyseBalance([...rowsL, { ...row('left', 6, 6.2), ok: false, S: null, note: 'plug out' }]); assert.equal(bad.used, 5, 'a row that is not a balance is left out of S'); assert.ok(bad.flags.some((f) => /left out/.test(f)), 'and the notebook says so');
  assert.deepEqual(analyseBalance([]).flags, [], 'an empty notebook flags nothing'); assert.ok(Number.isNaN(analyseBalance([]).S));
  const off = analyseBalance([4, 5, 6, 7, 8].map((R) => { const r = row('left', R + 0.3, 6.2); return { ...r, R }; })); assert.ok(off.intercept < -0.2, `a box that reads 0.3 Ω less than it is leaves an intercept (${off.intercept.toFixed(2)} Ω)`);
  ok.push('the notebook: S is the mean over the arrangement, the mean of the two once interchanged, half the difference is the end correction, R against l/(100 − l) has slope S and the box’s offset as intercept; each of one arrangement only, a null near an end, a protective resistance in, a hot wire, a scrape, scatter and a row that is not a balance is flagged');
}

console.log('bridge kit VERIFIED\n');
ok.forEach((l, i) => console.log(` ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
