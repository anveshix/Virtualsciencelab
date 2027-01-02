/**
 * verify.mjs — XI-PHY-A08, does the period of a simple pendulum depend on the mass of the bob?
 *
 * The pendulum is the kit's (shared/pendulum/verify.mjs holds the integrator to closed forms); here the notebook is held to the physics and to the student. A scripted student works the
 * sheet — callipers and their zero, each bob on the balance (tared, settled), the effective length set to 100 cm against the rule for each bob, twenty swings timed — and must find that the
 * period does not depend on the mass, with a verdict that follows the error of the watch. Then each way of being misled is made on purpose and must change the numbers and the notebook as it
 * should: the hooks that hang the bobs at different lengths, a bob of another size, a light stand that sags more under a heavy bob, a swing of 30° that the light bob loses faster, a fast
 * clock, a balance not tared / not settled / tared with the bob on, no callipers, too few or too alike bobs, a swing miscounted.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { analyseMass, AMP_LIMIT, REACTION, BOBS_ON_SHELF } from './engine/pendulumMass.js';
import { ALL_BOBS, STANDS, derive, massOf, periodAt } from '../../../../shared/pendulum/physics.js';
import { DIGITAL } from '../../../../shared/measure/instruments.js';
import { balanceOf } from '../../../../shared/pendulum/balanceKit.js';
import { linearFit } from '../../../../shared/numerics.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const has = (a, key) => a.flags.some((f) => f.key === key);
const flagKeys = (a) => a.flags.map((f) => f.key).join(', ') || 'none';
const SAME = ['alum28', 'steel28', 'brass28', 'lead28', 'shell28'];

/* ── 1 · The careful student ──────────────────────────────────────────────────────────────────── */
let base;
{
  base = R.careful();
  assert.equal(base.rows.length, 5); assert.equal(base.flags.length, 0, `a careful student has nothing flagged (${flagKeys(base)})`);
  assert.equal(base.verdict, 'independent', 'the periods agree within the error of the watch');
  assert.ok(base.range < 2 * base.u, `the periods differ by ${(base.range * 1000).toFixed(1)} ms, the watch allows ±${(base.u * 1000).toFixed(1)}`);
  near(base.u, REACTION / 20, 1e-12, 'the error is the sheet’s: reaction time ÷ swings');
  assert.ok(!base.trendSig, 'and there is no trend with mass'); near(base.Lref, 1.0, 0.0006, 'every pendulum was set to 100 cm');
  const spreadL = Math.max(...base.rows.map((r) => r.L)) - Math.min(...base.rows.map((r) => r.L)); assert.ok(spreadL < 0.0012, `lengths agree to ${(spreadL * 1000).toFixed(2)} mm`);
  /* the masses are the balance's: the bob's own, to the 0.01 g it can give and a few hundredths for its noise */
  for (const r of base.rows) { near(r.m, r.hidden.mTrue * 1000, 0.06, `${r.bobLabel}: mass from the balance`); near(r.rad.d, r.hidden.dMm, 0.16, `${r.bobLabel}: diameter from the callipers`); }
  near(Math.max(...base.rows.map((r) => r.m)) / Math.min(...base.rows.map((r) => r.m)), 131.3 / 17.2, 0.25, 'the masses span a factor of nearly eight');
  /* what the physics gives: the same-size bobs at one true length on the heavy stand have periods within 0.01 % */
  const T0 = SAME.map((id) => derive({ bob: ALL_BOBS[id], stand: STANDS.heavy, ell: 1.0 - ALL_BOBS[id].dMm / 2000 }).T0);
  assert.ok((Math.max(...T0) - Math.min(...T0)) / T0[0] < 2e-4, `true small-swing periods at one length agree to ${(((Math.max(...T0) - Math.min(...T0)) / T0[0]) * 1e6).toFixed(0)} ppm: the mass drops out`);
  for (const r of base.rows) { const bob = ALL_BOBS[r.bob]; const p = derive({ bob, stand: STANDS.heavy, ell: r.hidden.Ltrue - bob.dMm / 2000 - r.hidden.droop }); near(r.hidden.Treal / periodAt(p.T0, (r.hidden.ampStart * Math.PI) / 180), 1, 2e-3, `${r.bobLabel}: the bob’s own swing is the exact pendulum’s`); }
  /* the table is the student's: units, the columns, the length column is rule + radius */
  const t = base.table[0]; assert.deepEqual(Object.keys(t), ['id', 'n', 'bob', 'm', 'd', 'ell', 'L', 'N', 't', 'T', 'T1', 'ang', 'note']);
  near(Number(t.L), Number(t.ell) + 1.4, 0.02, 'L is the rule reading plus the radius'); near(Number(t.T), Number(t.t) / Number(t.N), 0.0006, 'T is t/N');
  assert.equal(base.truth, null, 'nothing about the bench is shown before the reveal');
  ok.push(`a careful student (callipers, balance, 100 cm set bob by bob, 20 swings of five bobs from ${Math.min(...base.rows.map((r) => r.m)).toFixed(0)} to ${Math.max(...base.rows.map((r) => r.m)).toFixed(0)} g) finds the periods differ by ${(base.range * 1000).toFixed(1)} ms against the ±${(base.u * 1000).toFixed(1)} ms of the watch, no trend with mass, no flag, and the verdict “does not depend”; the true periods of those bobs at one length agree to 0.02 %, the masses to 0.06 g, the diameters to 0.16 mm`);
}

/* ── 1b · Timing each bob again and again: the means agree, and the verdict does not drift with the number of rows ─ */
{
  const a = R.careful({ repeats: 12 });
  assert.equal(a.rows.length, 60); assert.equal(a.verdict, 'independent', `sixty timings of five bobs still agree (${flagKeys(a)})`); assert.equal(a.flags.length, 0);
  const means = a.bobs.map((b) => b.T1); assert.ok(Math.max(...means) - Math.min(...means) < 0.004, `the means of twelve timings of each bob agree to ${((Math.max(...means) - Math.min(...means)) * 1000).toFixed(1)} ms`);
  assert.ok(Math.abs(a.slope100) < 3 * a.se100, `and there is no trend with mass (${a.slope100.toFixed(2)} ± ${a.se100.toFixed(2)} ms per 100 g)`);
  ok.push(`twelve timings of each of five bobs (sixty rows) give means that agree to ${((Math.max(...means) - Math.min(...means)) * 1000).toFixed(1)} ms and a slope of ${a.slope100.toFixed(2)} ± ${a.se100.toFixed(2)} ms per 100 g: the verdict does not drift with the number of rows, because bobs are compared by their mean periods`);
}

/* ── 2 · The hooks: the same thread, a different bob ─────────────────────────────────────────── */
{
  const a = R.careful({ resetLength: false });
  assert.ok(has(a, 'length'), `the thread left as it was while the bobs were changed: flagged (${flagKeys(a)})`);
  const Ls = a.rows.map((r) => r.L); const spread = Math.max(...Ls) - Math.min(...Ls);
  near(spread, 0.012, 0.0025, 'the hooks differ by 12 mm and so do the lengths');
  const rawRange = Math.max(...a.rows.map((r) => r.T)) - Math.min(...a.rows.map((r) => r.T));
  assert.ok(rawRange > 2 * a.u * 0.9, `the raw periods differ by ${(rawRange * 1000).toFixed(1)} ms — about what the watch can resolve`);
  assert.ok(a.range < rawRange, 'the last column, T brought to the mean length, takes the length out'); assert.ok(a.table.some((r) => /length differs/.test(r.note)));
  get().reveal(); const tr = get().analysis.truth; for (const r of tr.rows) assert.ok(Math.abs(r.dL) < 3, `row ${r.n}: the student's L is the real one to ${r.dL.toFixed(1)} mm (they measured it)`);
  ok.push(`bobs changed without resetting the thread hang at lengths that differ by 12 mm (the hooks): flagged with the lengths, the raw periods then differ by ${(rawRange * 1000).toFixed(1)} ms, and the column that brings every T to the mean length takes it out (${(a.range * 1000).toFixed(1)} ms)`);
}

/* ── 3 · A bob of another size ───────────────────────────────────────────────────────────────── */
{
  const a = R.careful({ bobs: [...SAME, 'pith'] });
  assert.ok(has(a, 'size'), `the pith ball is bigger: flagged (${flagKeys(a)})`); assert.ok(a.table.at(-1).note.includes('another size'));
  const pith = a.rows.at(-1); const others = a.rows.slice(0, 5); const dT = pith.T1 - others.reduce((x, r) => x + r.T1, 0) / 5;
  near(dT, 0.0139, 0.0075, 'a bob 40.6 mm across and 3 g has a period 0.7 % longer: the air it lifts and carries');
  assert.equal(a.verdict, 'depends', 'and the verdict sees a difference'); assert.ok(a.range > 2 * a.u);
  get().reveal(); const tr = get().analysis.truth; assert.ok(tr.rows.at(-1).notes.some((n) => /40\.6 mm across/.test(n)), `the reveal says why: ${tr.rows.at(-1).notes}`);
  near(tr.spreadSame, 0.0002, 0.0004, 'and that the five of one size would have agreed to a fraction of a millisecond'); assert.ok(tr.spreadAll > 0.012);
  const un = R.careful({ bobs: [...SAME, 'pith'], calipers: false, radius: false }); assert.ok(has(un, 'radius'), 'without the callipers nothing says the sizes are the same'); assert.ok(!has(un, 'size'));
  ok.push(`the pith ball (40.6 mm, 3 g) has a period ${(dT * 1000).toFixed(1)} ms longer than the five bobs of 28 mm — buoyancy and the air it carries — so the notebook flags the size, the verdict says the periods differ, and the reveal puts the cause in the pith row; without callipers it is the missing radius that is flagged`);
}

/* ── 4 · A light stand: mass appears to matter, through the support ──────────────────────────── */
{
  const a = R.careful({ stand: 'light' });
  assert.equal(a.verdict, 'depends', 'a light stand sags more under a heavy bob'); assert.ok(a.trendSig, `a trend with mass: ${a.slope100.toFixed(2)} ± ${a.se100.toFixed(2)} ms per 100 g`);
  const phys = linearFit(SAME.map((id) => { const b = ALL_BOBS[id]; return [massOf(b) * 1000, derive({ bob: b, stand: STANDS.light, ell: 1.0 - b.dMm / 2000 }).T0]; })).slope * 100000;
  near(a.slope100, phys, 4 * a.se100 + 1, `the slope ${a.slope100.toFixed(1)} ms/100 g is what the stand’s sag makes (${phys.toFixed(1)})`);
  get().reveal(); const tr = get().analysis.truth; assert.ok(tr.rows.every((r) => r.notes.some((n) => /stand sagged/.test(n))), 'the reveal says the stand sagged under each bob');
  const sag = tr.rows.map((r) => Number(/sagged ([\d.]+) mm/.exec(r.notes.find((n) => /sagged/.test(n)))[1])); near(Math.max(...sag), 8.6, 0.6, 'by 8.6 mm under the lead bob'); near(Math.min(...sag), 1.1, 0.3, 'and 1.1 mm under the shell');
  ok.push(`on a light stand the period rises with mass by ${a.slope100.toFixed(1)} ± ${a.se100.toFixed(1)} ms per 100 g (the stand’s physics: ${phys.toFixed(1)}): the verdict says the periods differ, and the reveal puts the sag (1.1 to 8.6 mm) in each row`);
}

/* ── 5 · The balance ─────────────────────────────────────────────────────────────────────────── */
{
  get().reset(); get().clearRows(); get().setBob('steel28');
  const zero = get().balZero; assert.ok(Math.abs(zero) <= 2.5 * DIGITAL.zeroSd);
  near(Number(balanceOf(get()).text), Math.round(zero * 100) / 100, 0.0101, 'the empty pan reads the balance’s own offset');
  get().tareBalance(); assert.equal(balanceOf(get()).text, '0.00', 'tared, the empty pan reads nothing');
  get().setPan('brass28'); assert.equal(balanceOf(get()).stable, false, 'just loaded, the cell is ringing'); const ringing = Number(balanceOf(get()).text); get().advance(2);
  assert.equal(balanceOf(get()).stable, true); const settled = Number(balanceOf(get()).text); near(settled, 97.9, 0.1, 'the brass bob weighs 97.9 g'); near(ringing, settled, 0.75, 'the ringing is within 0.7 g');
  get().setPan('steel28'); assert.equal(get().pan, 'brass28', 'the bob on the thread cannot be put on the pan'); assert.equal(get().message.key, 'on-thread');
  get().setBob('lead28'); get().setBob('brass28'); assert.equal(get().pan, null, 'a bob hung on the thread leaves the pan'); assert.equal(get().bobId, 'brass28');
  get().recordMass(); assert.equal(get().message.key, 'pan-empty'); assert.equal(get().weighs.length, 0);
  /* untared: the offset is in the reading */
  get().reset(); get().clearRows(); get().setBob('steel28'); get().setPan('brass28'); get().advance(2.5); const u = balanceOf(get()).value;
  near(u, massOf(ALL_BOBS.brass28) * 1000 + get().balZero, 0.012, 'a balance not tared carries its offset into the weighing');
  get().recordMass(); assert.equal(get().weighs[0].tared, false); assert.equal(get().weighs[0].stable, true);
  /* unsettled and tared with the bob on */
  get().setPan('none'); get().setPan('lead28'); get().recordMass(); assert.equal(get().weighs[1].stable, false, 'written down while ringing');
  get().advance(2.5); get().tareBalance(); assert.equal(balanceOf(get()).text, '0.00', 'tared with the bob on, the pan reads nothing'); get().recordMass(); assert.equal(get().weighs[2].tared, false, 'and the weighing says it was not tared on an empty pan');
  get().setPan('none'); get().advance(2); assert.ok(Number(balanceOf(get()).text) < -100, 'taking the bob off then reads minus its weight');
  /* what the careful student's notebook gets from each mistake */
  const nt = R.careful({ tare: false }); assert.ok(has(nt, 'balance') && !has(nt, 'unsettled'), `no tare: ${flagKeys(nt)}`);
  for (const r of nt.rows) near(r.m - r.hidden.mTrue * 1000, get().balZero, 0.02, `${r.bobLabel}: every mass is out by the balance’s offset`);
  const us = R.careful({ settle: false }); assert.ok(has(us, 'unsettled'), `unsettled: ${flagKeys(us)}`);
  const tl = R.careful({ tareLoaded: true }); assert.ok(has(tl, 'tared-loaded'), `tared with the bob on: ${flagKeys(tl)}`);
  const nb = R.careful({ weigh: false }); assert.ok(has(nb, 'no-mass') && Number.isNaN(nb.slope100), 'without the balance there is no mass, and no trend'); assert.equal(nb.verdict, 'independent', 'the periods still compare');
  ok.push('the electronic balance: the empty pan reads its own offset until tared; a load rings for 1.6 s and the figure is out by up to 0.7 g while it does; the bob on the thread cannot be on the pan, and a bob hung leaves it; an untared weighing carries the offset (to 0.01 g), one written down while ringing is flagged, tared with the bob on the pan reads zero, and taking it off reads minus its weight; each of those mistakes, and no balance at all, is flagged in the notebook');
}

/* ── 6 · The swing, the clock, the count, the number of bobs ─────────────────────────────────── */
{
  const w = R.careful({ pullDeg: 30 }); assert.ok(has(w, 'amplitude') && w.table.every((r) => /30° swing/.test(r.note)), `30°: ${flagKeys(w)}`);
  const lightest = w.rows.find((r) => r.bob === 'shell28'); const heaviest = w.rows.find((r) => r.bob === 'lead28');
  assert.ok(lightest.hidden.ampStart > 25, 'wide swings were timed'); assert.ok(heaviest.T1 > lightest.T1, 'a wide swing: the light bob, which loses its amplitude faster, has the shorter period');
  const a14 = R.careful({ pullDeg: 14 }); const a17 = R.careful({ pullDeg: 17 }); assert.ok(!has(a14, 'amplitude') && has(a17, 'amplitude'), 'the line is drawn at 15°'); assert.equal(AMP_LIMIT, 15);
  const fast = R.careful({ speed: 10, reaction: { mean: 0.15, sd: 0.05 } }); assert.ok(has(fast, 'fast') && fast.table.every((r) => /clock ×10/.test(r.note)), `fast: ${flagKeys(fast)}`); assert.ok(fast.range > 3 * base.range);
  const few = R.careful({ bobs: ['steel28', 'brass28', 'lead28'] }); assert.ok(has(few, 'few-masses') && has(few, 'narrow'), `three heavy bobs: ${flagKeys(few)}`);
  const brief = R.careful({ N: 5 }); assert.ok(has(brief, 'brief'), `five swings: ${flagKeys(brief)}`);
  const nz = R.careful({ zero: false }); assert.ok(has(nz, 'zero'), `no zero error: ${flagKeys(nz)}`);
  /* a swing miscounted */
  get().reset(); get().clearRows(); get().setSpeed(1);
  const bobs = ['alum28', 'steel28', 'brass28', 'lead28', 'shell28']; const calib = R.careful({ bobs });
  void calib;
  get().clearRows(); R.measureBob({ zeros: 3 });
  bobs.forEach((id, i) => { get().catchBob(); get().setBob(id); R.measureBob({ zeros: 0 }); R.setLength(1.0); get().noteLength(); R.timeRun({ miscount: i === 2 ? 1 : 0, rngSeed: 300 + i }); });
  const m = get().analysis; assert.deepEqual(m.wild, [3], `a swing miscounted by one is the one far from the rest (${m.wild})`); assert.ok(has(m, 'wild'));
  get().reveal(); assert.ok(get().analysis.truth.rows[2].notes.some((n) => /you counted 21/.test(n)), `and the reveal says so: ${get().analysis.truth.rows[2].notes}`);
  ok.push('a 30° swing is flagged on every row, and the lighter bob, which loses its amplitude faster, comes out with the shorter period; the line falls between 14° and 17°; a fast clock is flagged and scatters the periods threefold; three heavy bobs are too few and too alike; five swings are too brief; a zero error not taken is flagged; a swing counted 21 for 20 is the one row far from the rest, and the reveal says so');
}

/* ── 7 · The notebook ────────────────────────────────────────────────────────────────────────── */
{
  get().reset(); get().clearRows(); get().recordRun(); assert.equal(get().message.key, 'no-time');
  get().watchStart(); get().advance(1); get().watchStop(); get().recordRun(); assert.equal(get().message.key, 'no-length'); get().noteLength(); get().recordRun(); assert.equal(get().message.key, 'no-count');
  get().tallyUp(); get().recordRun(); assert.equal(get().rows.length, 1); assert.equal(get().rows[0].hidden.standId, 'heavy'); assert.equal(get().rows[0].hidden.dMm, ALL_BOBS.steel28.dMm);
  get().dropRow(); assert.equal(get().rows.length, 0); get().reveal(); assert.equal(get().message.key, 'nothing-yet'); assert.equal(get().revealed, false);
  const a = R.careful(); const ref = get().analysis; get().setEye('left'); assert.equal(get().analysis, ref, 'the analysis is the same object until the notebook changes');
  const rows = get().rows; const weighs = get().weighs; get().reset(); assert.equal(get().rows, rows, 'a new bench keeps the rows'); assert.equal(get().weighs, weighs, 'and the weighings'); assert.equal(get().swing, 'still'); assert.equal(get().tare, 0);
  get().clearRows(); assert.equal(get().weighs.length, 0); assert.equal(get().dias.length + get().zeros.length, 0); assert.equal(get().analysis.empty, true);
  const b = R.careful(); assert.deepEqual(a.table, b.table, 'the same session twice is the same notebook'); assert.equal(a.range, b.range);
  assert.equal(analyseMass({ rows: [], dias: [], zeros: [], weighs: [] }).empty, true); assert.equal(analyseMass({ rows: [], dias: [], zeros: [], weighs: [{ n: 1, bob: 'steel28', obs: 90, stable: true, tared: true }] }).empty, false);
  assert.deepEqual(BOBS_ON_SHELF, [...SAME, 'pith']);
  ok.push('the notebook will not take a run without a time, a length and a count; a row can be dropped, the book cleared (rows, callipers and weighings together), the reveal waits for rows; the analysis is the same object until the notebook changes; a new bench keeps what was written; and the same session twice is the same notebook');
}

console.log('XI-PHY-A08 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
