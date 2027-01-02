/**
 * verify.mjs — XI-PHY-A07, the simple pendulum: L–T² and g.
 *
 * The pendulum itself is the kit's (shared/pendulum/verify.mjs holds the integrator, the air, the thread and the stand to closed forms); here the notebook is held to the physics and to the
 * student: a scripted student working the sheet — callipers and their zero, the rule, twenty swings at six lengths — must get g and the second's pendulum from the slope of T² against L to what
 * perfect instruments would give, and then each mistake is made on purpose (the radius not added, the zero error not taken, a swing of 30°, a push, a swing miscounted, a length changed after it
 * was noted, the watch started with the bob still in the hand, a fast clock, too few or too close lengths, a light stand, a draught) and must change the numbers and the notebook as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { analysePendulum, radiusOf, AMP_LIMIT, TRUE_G, BOBS_ON_SHELF } from './engine/pendulum.js';
import { BOBS, STANDS, derive, G, THREAD } from '../../../../shared/pendulum/physics.js';
import { linearFit } from '../../../../shared/numerics.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const has = (a, key) => a.flags.some((f) => f.key === key);
const flagKeys = (a) => a.flags.map((f) => f.key).join(', ') || 'none';
const KNOTS = [40, 55, 70, 85, 100, 120];
/** A custom plan: the bob measured, then one timing per length, each by `plan(knotCm, index)`. */
const session = (plan, { knots = KNOTS, stand = 'heavy', bob = 'steel', medium = 'still' } = {}) => {
  get().reset(); get().clearRows(); get().setSpeed(1); get().catchBob(); get().setBob(bob); get().setStand(stand); get().setMedium(medium); R.measureBob();
  knots.forEach((k, i) => plan(k, i));
  return get().analysis;
};
const timed = (extra = {}) => (k, i) => { get().catchBob(); get().setKnot(k); get().noteLength(); R.timeRun({ rngSeed: 7 + i, ...extra }); };

/* ── 1 · The careful student ──────────────────────────────────────────────────────────────────── */
let base;
{
  base = R.careful();
  assert.equal(base.rows.length, 6); assert.equal(base.flags.length, 0, `a careful student has nothing flagged (${flagKeys(base)})`);
  rel(base.g, TRUE_G, 0.01, 'g from the slope of T² against L'); assert.ok(base.sg < 0.06 && base.sg > 0.003, `its uncertainty: ${base.sg}`);
  /* what perfect instruments would give: the same line from the true periods and true lengths */
  const rows = base.rows; const ideal = linearFit(rows.map((r) => [r.hidden.Ltrue, r.hidden.Treal ** 2])); const gIdeal = (4 * Math.PI ** 2) / ideal.slope;
  rel(gIdeal, TRUE_G, 0.0025, 'the true periods and true lengths of the same swings give the lab’s g (to the air and the 8° swing)');
  rel(base.g, gIdeal, 0.006, 'and the student’s line gives what perfect instruments would');
  for (const r of rows) { rel(r.T, r.hidden.Treal, 0.004, `row ${r.n}: the period from the watch is the swing's`); assert.ok(Math.abs(r.hidden.span / r.hidden.Treal - r.N) < 0.3, `row ${r.n}: ${r.N} swings`); }
  /* the second's pendulum */
  let lo = 0.5; let hi = 1.5; for (let k = 0; k < 60; k += 1) { const mid = (lo + hi) / 2; (derive({ bob: BOBS.steel, stand: STANDS.heavy, ell: mid - 0.0125 }).T0 < 2 ? (lo = mid) : (hi = mid)); }
  near(base.L2, lo, 0.012, `the second's pendulum from the graph, ${(base.L2 * 100).toFixed(1)} cm, is the true ${(lo * 100).toFixed(1)} cm`);
  near(base.L2 * 100, 99.2, 1.2, 'and is about 99 cm');
  assert.ok(Math.abs(base.offset) < 0.008, `the line passes through the origin to a few millimetres of length (${(base.offset * 1000).toFixed(1)} mm)`);
  assert.ok(base.fit.r2 > 0.9999, 'the points lie on the line');
  const t = base.table[0]; assert.deepEqual(Object.keys(t), ['id', 'n', 'bob', 'ell', 'rad', 'L', 'N', 't', 'T', 'T2', 'pull', 'ang', 'note']); assert.equal(t.bob, 'steel'); assert.equal(t.rad, '1.25');
  near(Number(t.L), Number(t.ell) + Number(t.rad), 0.011, 'L is the rule reading plus the radius'); near(Number(t.T), Number(t.t) / Number(t.N), 0.0006, 'T is t/N');
  near(radiusOf(get().dias, get().zeros, 'steel').d, 24.94, 0.1, 'the callipers gave the diameter of the steel bob less the zero error');
  near(radiusOf(get().dias, get().zeros, 'steel').zero, 0.2, 1e-9, 'the zero error of this pair is +0.2 mm');
  assert.equal(base.truth, null, 'nothing about the bench is shown before the reveal');
  ok.push(`a careful student (callipers with their zero, rule, 20 swings at 6 lengths from 40 to 120 cm) gets g = ${base.g.toFixed(2)} ± ${base.sg.toFixed(2)} m/s² against the lab's ${TRUE_G} (what perfect instruments give for the same swings: ${gIdeal.toFixed(2)}), the second's pendulum at ${(base.L2 * 100).toFixed(1)} cm against the true ${(lo * 100).toFixed(1)}, a line through the origin to ${(Math.abs(base.offset) * 1000).toFixed(1)} mm, and no flag`);
}

/* ── 2 · The radius, the zero error, the amplitude ────────────────────────────────────────────── */
{
  const a = R.careful({ radius: false });
  assert.ok(has(a, 'radius') && has(a, 'intercept'), `no radius: flagged (${flagKeys(a)})`); rel(a.g, base.g, 0.002, 'the slope does not care that every L is short by r');
  near(a.offset - base.offset, 0.0125, 0.0012, 'the line is displaced by the bob’s radius, 12.5 mm'); assert.ok(a.gMean < base.gMean - 0.1, 'and g from a single reading, 4π²L/T², is low (the shortest length most)');
  assert.ok(/centre|CENTRE/.test(a.flags.find((f) => f.key === 'radius').text), 'it says what L is'); assert.equal(a.table[0].rad, '—');
  const nz = R.careful({ zero: false }); assert.ok(has(nz, 'zero') && !has(nz, 'radius'), `no zero error: flagged (${flagKeys(nz)})`);
  const d0 = radiusOf(get().dias, get().zeros, 'steel'); near(d0.d, 25.14, 0.1, 'the diameter is then 0.2 mm too big'); assert.equal(d0.hasZero, false);
  const w30 = R.careful({ pullDeg: 30 }); assert.ok(has(w30, 'amplitude'), `30°: flagged (${flagKeys(w30)})`);
  const q30 = w30.g / base.g; assert.ok(q30 > 0.965 && q30 < 0.98, `a 30° swing makes T longer by about θ²/16 = 1.7 % and g come out too small by twice that (${((1 - q30) * 100).toFixed(1)} % less than the 8° line: a little under 3.4 % because the swing loses amplitude while it is timed)`);
  for (const r of w30.rows) { const T0 = 2 * Math.PI * Math.sqrt(r.hidden.Ltrue / G); const x = r.hidden.Treal / T0; assert.ok(x > 1.012 && x < 1.0185, `row ${r.n}: a 30° swing has a period ${((x - 1) * 100).toFixed(2)} % longer than the small swing's`); }
  assert.ok(w30.table.every((r) => /30° swing/.test(r.note)), 'every row says it was a wide swing');
  const a14 = R.careful({ pullDeg: 14 }); const a17 = R.careful({ pullDeg: 17 }); assert.ok(!has(a14, 'amplitude') && has(a17, 'amplitude'), 'the line is drawn at 15°');
  assert.equal(AMP_LIMIT, 15);
  ok.push('the radius left out shifts the line by 12.5 mm and is flagged, with g from one reading low while the slope is not; the zero error left out is flagged and makes the diameter 0.2 mm big; a 30° swing makes T longer by 1.4–1.7 % (θ²/16, less what the swing loses while it is timed) and g come out 2.6 % small, and is flagged on every row, the line falling between 14° and 17°');
}

/* ── 3 · The push, the miscount, the length changed, the watch started too early ──────────────── */
{
  const push = R.careful({ style: 'push' }); get().reveal(); const tr = get().analysis.truth;
  assert.ok(tr.rows.filter((r) => r.notes.some((n) => /ellipse/.test(n))).length >= 2, 'a push shows in the revealed notes as an ellipse'); get().clearRows(); void push;
  const gentle = R.careful(); get().reveal(); assert.ok(!get().analysis.truth.rows.some((r) => r.notes.some((n) => /ellipse/.test(n))), 'let go gently there is no ellipse'); get().clearRows();

  const mis = session((k, i) => { get().catchBob(); get().setKnot(k); get().noteLength(); R.timeRun({ miscount: i === 2 ? 1 : 0, rngSeed: 7 + i }); });
  assert.deepEqual(mis.wild, [3], `a swing miscounted by one is the one off the line (${mis.wild})`); assert.ok(has(mis, 'wild'));
  get().reveal(); assert.ok(get().analysis.truth.rows[2].notes.some((n) => /you counted 21/.test(n)), `and the reveal says so: ${get().analysis.truth.rows[2].notes}`);
  assert.deepEqual(get().analysis.truth.rows.filter((r) => r.notes.length).map((r) => r.n), [3], 'and only that one');

  const stale = session((k, i) => { get().catchBob(); get().setKnot(k); get().noteLength(); if (i === 3) get().setKnot(k + 20); R.timeRun({ rngSeed: 7 + i }); });
  assert.deepEqual(stale.wild, [4], 'a length changed after it was noted is off the line'); get().reveal(); assert.ok(get().analysis.truth.rows[3].notes.some((n) => /changed after you noted/.test(n)));
  assert.ok(get().analysis.truth.rows[3].dL < -150, `by about 20 cm of length (${get().analysis.truth.rows[3].dL} mm)`);

  const held = session((k, i) => { get().catchBob(); get().setKnot(k); get().noteLength(); R.timeRun({ startHeld: i === 1, rngSeed: 7 + i }); });
  assert.deepEqual(held.wild, [2], 'a watch started with the bob still in the hand reads long'); get().reveal(); assert.ok(get().analysis.truth.rows[1].notes.some((n) => /still held/.test(n)));
  assert.ok(held.rows[1].t > base.rows[1].t + 1, 'by the time the bob was held');
  void gentle;
  ok.push('a push sends the bob round an ellipse that the reveal reports; a swing counted 21 for 20, a length changed after it was noted, a watch started with the bob still held each make exactly that row lie off the line, are flagged as off the line, and are named by the reveal');
}

/* ── 4 · The clock, too few lengths, too close lengths, short timings ─────────────────────────── */
{
  const fast = R.careful({ speed: 10, reaction: { mean: 0.15, sd: 0.05 } });
  assert.ok(has(fast, 'fast'), 'a fast clock is flagged'); assert.ok(fast.table.every((r) => /clock ×10/.test(r.note))); assert.ok(fast.sg > 5 * base.sg, `and the scatter is far greater (${fast.sg} against ${base.sg})`);
  const wall = R.careful({ speed: 1, reaction: { mean: 0.15, sd: 0.05 } }); assert.ok(wall.sg < fast.sg / 4, 'at real time the same thumb does far better');
  const few = R.careful({ knots: [50, 80, 110] }); assert.ok(has(few, 'few-lengths'), 'three lengths are too few'); rel(few.g, TRUE_G, 0.012, 'but their line is still a line');
  const narrow = R.careful({ knots: [90, 92, 94, 96, 98, 100] }); assert.ok(has(narrow, 'narrow') && !has(narrow, 'few-lengths')); assert.ok(narrow.sg > 5 * base.sg, 'a narrow range of lengths leaves the slope uncertain');
  const brief = R.careful({ N: 5 }); assert.ok(has(brief, 'brief'), 'five swings is a short timing'); assert.ok(brief.table.every((r) => /few swings/.test(r.note)));
  assert.ok(brief.sg > 2 * base.sg, 'and the line is worse for it');
  ok.push(`a fast clock (×10 with a thumb that varies by 50 ms) is flagged on every row and the uncertainty in g grows ${(fast.sg / base.sg).toFixed(0)}-fold; three lengths, six close ones, and five swings are each flagged and each worsens the line as it should`);
}

/* ── 5 · The stand, the bob, the draught ──────────────────────────────────────────────────────── */
{
  const light = R.careful({ stand: 'light' }); const heavy = base;
  const mdL = (a) => a.rows.reduce((s, r) => s + (r.hidden.Ltrue - r.L), 0) / a.rows.length;
  near(mdL(light) - mdL(heavy), (BOBS.steel.rho * (4 / 3) * Math.PI * (BOBS.steel.dMm / 2000) ** 3 * G) / STANDS.light.K, 0.0004, 'a light stand puts the pivot lower by m g / K (4 mm for steel) and the line shows it');
  rel(light.g, TRUE_G, 0.012, 'g is still found');
  const decay = (stand) => { get().reset(); get().clearRows(); get().setStand(stand); get().setKnot(70); get().pullAside(10); get().release(); get().advance(60); const t = get().log.turns; return Math.abs(t.at(-1).x) / Math.abs(t[0].x); };
  const dh = decay('heavy'); const dl = decay('light'); assert.ok(dh > 0.95 && dl < dh - 0.15, `the heavy stand lets the bob swing on (${dh.toFixed(3)} after 60 s); the light one takes it (${dl.toFixed(3)})`);
  for (const bob of BOBS_ON_SHELF) { const a = R.careful({ bob }); rel(a.g, TRUE_G, 0.012, `${bob}: g`); assert.equal(a.rows[0].bob, bob); }
  const draught = R.careful({ bob: 'wood', medium: 'draught' }); rel(draught.g, TRUE_G, 0.03, 'a draught does not stop a wooden bob keeping time to 3 %'); assert.ok(draught.sg > 1.5 * R.careful({ bob: 'wood' }).sg, 'but it does scatter the points');
  const eye = R.careful({ eye: 'left' }); near(eye.offset - base.offset, 0.0015, 0.0008, 'read from the left, the rule gives every length 1.5 mm short: the line has to be moved by that to the right'); rel(eye.g, base.g, 0.004);
  ok.push('a light stand lowers the pivot by m g / K (4 mm) and the line shows it, and its bob stops swinging far sooner; each of the four bobs gives g to 1.2 %; a draught scatters the points of a light bob without stopping it keeping time; an eye to the left reads every length 1.5 mm short');
}

/* ── 6 · The notebook: what it will not take, what it keeps ───────────────────────────────────── */
{
  get().reset(); get().clearRows(); get().recordRun(); assert.equal(get().message.key, 'no-time');
  get().watchStart(); get().advance(1); get().watchStop(); get().recordRun(); assert.equal(get().message.key, 'no-length'); get().noteLength(); get().recordRun(); assert.equal(get().message.key, 'no-count');
  get().tallyUp(); get().recordRun(); assert.equal(get().rows.length, 1, 'a run, a length and a count make a row'); assert.equal(get().watchRun, 'idle', 'the watch is cleared for the next'); assert.equal(get().tally, 0);
  get().recordRun(); assert.equal(get().message.key, 'no-time', 'the same run is not recorded twice');
  get().dropRow(); assert.equal(get().rows.length, 0); get().reveal(); assert.equal(get().message.key, 'nothing-yet'); assert.equal(get().revealed, false);
  R.careful(); const ref = get().analysis; get().setEye('left'); assert.equal(get().analysis, ref, 'the analysis is the same object until the notebook changes');
  const n = get().rows.length; get().dropRow(); assert.equal(get().rows.length, n - 1); assert.equal(get().analysis.rows.length, n - 1);
  get().reveal(); assert.ok(get().analysis.truth && get().revealed); near(get().analysis.truth.g, TRUE_G, 1e-12); get().clearRows(); assert.equal(get().revealed, false); assert.equal(get().analysis.truth, null); assert.equal(get().dias.length + get().zeros.length, 0);
  /* a new bench keeps the notebook */
  R.careful(); const rows = get().rows; get().reset(); assert.equal(get().rows, rows, 'a new bench leaves what was written in the notebook'); assert.equal(get().swing, 'still'); assert.equal(get().t, 0);
  /* determinism */
  const a = R.careful(); const b = R.careful(); assert.deepEqual(a.table, b.table, 'the same session twice is the same notebook'); assert.equal(a.g, b.g);
  /* only the notebook's own numbers */
  const out = analysePendulum({ rows: [], dias: [], zeros: [] }); assert.equal(out.empty, true); assert.equal(analysePendulum({ rows: [], dias: [{ bob: 'steel', obs: 25 }], zeros: [] }).empty, false);
  assert.ok(THREAD.lambda > 0);
  ok.push('the notebook will not take a run without a time, a length and a count, and does not take one twice; a row can be dropped, the whole book cleared, the reveal waits for rows; the analysis is the same object until the notebook changes; a new bench keeps what was written; and the same session twice is the same notebook');
}

console.log('XI-PHY-A07 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
