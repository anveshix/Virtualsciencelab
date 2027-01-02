/**
 * verify.mjs — XI-PHY-A05, the beam balance.
 *
 * The physics is the shared beam kit's (shared/beam/verify.mjs holds it to closed forms). Here a student robot works the bench the way
 * the sheet says — level it, close the case, find the zero from five turning points, choose weights with the half-release, note five
 * turning points, find the sensitivity from a second weighing, work out the mass — through the same store the interface drives, and
 * is held to the masses the sheet expects (24.386 g and 57.142 g, to ±0.02 g). Then each mistake the sheet lists is made on purpose
 * and must be noticed, and the same actions must give the same notebook.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useBeamBalance as S, CFG } from './engine/beambalance.js';
import { BALANCES, BODIES, WEIGHTS, WEAR0, OPTICS } from '../../../../shared/beam/beam.js';

const ok = [];
const get = () => S.getState();
const peek = () => get().peek();
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const IDS = WEIGHTS.map((w) => w.id);
const fresh = (balance = 'standard') => { get().reset(); get().clearLog(); get().setBalance(balance); get().setSpeed(0); };

/** Level it by the bubble: bring the near foot up or down until the bubble sits between its lines. */
const level = () => { for (let i = 0; i < 400 && Math.abs(peek().bubble) > 0.15; i += 1) get().setFootR(Number((get().feet.R - Math.sign(peek().bubble) * 0.05).toFixed(3))); };
/** Let the beam swing until the pointer turns, and note it. */
const toTurn = () => {
  let prev = peek().v;
  for (let k = 0; k < 4000; k += 1) {
    get().advanceBy(0.05); const v = peek().v;
    if ((prev !== 0 && v * prev < 0) || (prev === 0 && v !== 0 && k > 0 && false)) return true;
    if (v !== 0) prev = v;
  }
  return false;
};
/**
 * Release the beam the way the sheet says: half-way first, so the pointer goes to its side of the scale, then all the way; a gentle push
 * if the swing is too small to read; note five turning points — the first swings may run off the scale, let them die down — record the
 * resting point, arrest the beam.
 */
const series = () => {
  get().setArrest('half'); get().advanceBy(30); get().setArrest('free');
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < 50; i += 1) { get().advanceBy(0.1); const r = peek().r; lo = Math.min(lo, r); hi = Math.max(hi, r); }
  if (hi - lo < 2) get().swing();
  let noted = 0;
  for (let guard = 0; noted < 5 && guard < 80; guard += 1) {
    assert.ok(toTurn(), 'the pointer turns');
    if (Math.abs(peek().r) > 9.4) { get().clearMarks(); noted = 0; continue; }         // an end of the swing off the scale cannot be read: wait for the swing to die down
    get().notePoint(); noted += 1;
  }
  assert.equal(noted, 5, 'five turning points were found on the scale');
  get().recordSeries();
  const row = get().log.at(-1);
  get().setArrest('arrested');
  return row;
};
/** Half-release to see which way the pointer goes: the middle of its swing over half a minute, once the first swings have died down. + is the left pan heavier. */
const lean = () => {
  get().setArrest('half'); get().advanceBy(100);
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i < 300; i += 1) { get().advanceBy(0.1); const r = peek().r; lo = Math.min(lo, r); hi = Math.max(hi, r); }
  get().setArrest('arrested');
  return (lo + hi) / 2;
};
const onPan = (id) => get().pans.L.weights.includes(id) || get().pans.R.weights.includes(id);
const clearWeights = () => { for (const id of IDS) if (onPan(id)) get().toggleWeight(id); };
/** Weights in the other pan from the body, largest first, kept if the body is still the heavier; the last one, whichever way leaves the pointer nearer the middle. */
const balanceBody = (side = 'R') => {
  clearWeights(); get().setSide(side);
  const heavy = (r) => (side === 'R' ? r < 0 : r > 0);
  let lastRemoved = null; let rWithout = 0;
  for (const id of IDS) {
    get().toggleWeight(id);
    const r = lean();
    if (heavy(r)) { get().toggleWeight(id); lastRemoved = { id, r }; } else lastRemoved = null;
    if (id === IDS.at(-1) && lastRemoved) {                                // the half-release pointer saturates at ±2.5: trust it only if it has not
      rWithout = lean(); const sat = (r) => Math.abs(r) > 2.49;
      if (!sat(lastRemoved.r) && (sat(rWithout) || Math.abs(lastRemoved.r) < Math.abs(rWithout))) get().toggleWeight(id);
    }
  }
};
const setup = (balance = 'standard') => { fresh(balance); level(); get().setDoors('closed'); };
/**
 * The sensitivity weighing: 5 mg of rider, on the arm that brings the pointer back toward the middle, then the rider is taken off and the
 * weights' side restored.
 */
const withRider = (bodyPan) => {
  const last = get().log.at(-1); const R0 = get().analysis.R0 ?? 0; const W = bodyPan === 'L' ? 'R' : 'L';
  get().setSide(last.R - R0 > 0 ? 'R' : 'L');                                // R > 0: the left pan is the heavy one, so add to the right
  get().setRider(5);
  const row = series();
  get().setRider(0); get().setSide(W);
  return row;
};
const weigh = (body, side = 'L', trials = 3) => {
  get().setBody(body); get().placeBody(side); balanceBody(side === 'L' ? 'R' : 'L');
  const rows = [];
  for (let k = 0; k < trials; k += 1) rows.push(series());
  rows.push(withRider(side));
  return rows;
};

/* ── 1 · The bench begins as a bench does ──────────────────────────────────────────────────── */
{
  fresh();
  const s = get();
  assert.equal(s.arrest, 'arrested'); assert.equal(s.doors, 'open');
  assert.ok(Math.abs(peek().bubble) > 1, 'the base is out of level at the start');
  assert.deepEqual(s.pans, { L: { body: null, weights: [] }, R: { body: null, weights: [] } }, 'empty pans');
  assert.equal(s.log.length, 0);
  near(peek().rEq, 1.72, 0.5, 'the unlevelled zero is off by a division or two');
  level();
  near(peek().rEq, 0, 0.15, 'levelled by the bubble, the zero is within a tenth of a division of the scale\'s middle');
  ok.push('the bench begins unlevelled with the case open and the beam arrested; the bubble guides the feet and the zero comes back to the middle of the scale');
}

/* ── 2 · The zero ─────────────────────────────────────────────────────────────────────────────── */
{
  const out = [];
  for (const id of ['standard', 'sensitive', 'offset', 'unequal']) {
    setup(id);
    const rows = [series(), series(), series()];
    const a = get().analysis;
    near(a.R0, BALANCES[id].zeroDiv, 0.06, `${id}: the zero from five turning points, three times`);
    assert.ok(rows.every((r) => !r.note), `${id}: clean series are not flagged (${rows.map((r) => r.note).join(' | ')})`);
    out.push(`${id} R₀ = ${a.R0.toFixed(2)}`);
  }
  ok.push(`with the pans empty five turning points give the zero — ${out.join(', ')} div (the balance with the zero error reads 1.8)`);
}

/* ── 3 · Weighing A and B on the standard balance ───────────────────────────────────────────── */
{
  setup('standard');
  series(); series(); series();                                            // R₀
  const a = weigh('bodyA'); weigh('bodyB');
  const an = get().analysis;
  near(an.bodies.bodyA.M, 24.386, 0.02, 'body A, glass stopper: within the sheet\'s ±0.02 g of 24.386 g');
  near(an.bodies.bodyB.M, 57.142, 0.02, 'body B, steel cylinder: within ±0.02 g of 57.142 g');
  near(an.bodies.bodyA.corrected, BODIES.bodyA.vac, 0.006, 'A corrected for the air it displaces: its true mass');
  near(an.bodies.bodyB.corrected, BODIES.bodyB.vac, 0.006, 'B corrected for the air: its true mass');
  assert.ok(an.bodies.bodyA.M < BODIES.bodyA.vac - 0.004, 'in air the glass stopper reads a few milligrams light');
  const S = an.S['bodyA|L'];
  const k5 = (5 * (1 + get().box.err.rider / 10)) / 5;                         // the rider is not exactly on its mark either
  near(S.value, S.actual * k5, 0.02 * S.actual, `the sensitivity from the 5 mg of rider is the beam's own (the rider is ${(5 * k5).toFixed(3)} mg), to 2 %`);
  assert.ok(a.every((r) => r.flags && !r.flags.sameSide), 'no series flagged');
  ok.push(`on the standard balance A weighs ${an.bodies.bodyA.M.toFixed(4)} g in air (true ${BODIES.bodyA.vac} g; ${an.bodies.bodyA.corrected.toFixed(4)} g corrected for the air) and B ${an.bodies.bodyB.M.toFixed(4)} g (${an.bodies.bodyB.corrected.toFixed(4)} g corrected): the sheet's 24.386 and 57.142 g to ±0.02 g; S = ${S.value.toFixed(3)} div/mg against the beam's ${S.actual.toFixed(3)}`);
}

/* ── 4 · The sensitive balance and the offset one ───────────────────────────────────────────────── */
{
  const out = [];
  for (const id of ['sensitive', 'offset']) {
    setup(id); series(); series(); series();
    get().setBody('bodyA'); get().placeBody('L'); balanceBody('R');
    for (let k = 0; k < 3; k += 1) series();
    withRider('L');
    const an = get().analysis;
    near(an.R0, BALANCES[id].zeroDiv, 0.06, `${id}: zero`);
    near(an.bodies.bodyA.corrected, BODIES.bodyA.vac, 0.008, `${id}: A corrected`);
    const S = Object.values(an.S)[0];
    near(S.value, S.actual, 0.04 * S.actual, `${id}: sensitivity`);
    out.push(`${id}: ${an.bodies.bodyA.M.toFixed(4)} g, S ${S.value.toFixed(3)}`);
  }
  ok.push(`the sensitive balance and the one with the zero error give the same body — ${out.join('; ')} (the zero is taken into account)`);
}

/* ── 5 · Unequal arms and the double weighing ───────────────────────────────────────────────────── */
{
  setup('unequal'); series(); series(); series();
  get().setBody('bodyB'); get().placeBody('L'); balanceBody('R');
  series(); series(); series();
  withRider('L');
  const single = get().analysis.bodies.bodyB;
  assert.equal(single.both, false);
  const off = Math.abs(single.M - 57.142);
  /* now the pans are interchanged and the weights found again */
  get().interchange();
  assert.equal(get().pans.R.body, 'bodyB', 'the body is in the right pan');
  assert.equal(get().weightSide, 'L', 'and the weights now go in the left one');
  balanceBody('L');
  series(); series(); series();
  withRider('R');
  const an = get().analysis; const b = an.bodies.bodyB;
  assert.equal(b.both, true);
  near(b.M, BODIES.bodyB.vac, 0.007, 'the double weighing gives the mass (corrected for 0.16 mg of air, and the weights\' small errors)');
  const arms = an.summary.find((r) => /Ratio of the arms/.test(r.label));
  assert.ok(arms, 'the ratio of the arms is reported');
  near(arms.value, BALANCES.unequal.aL / BALANCES.unequal.aR, 3e-4, 'and the ratio of the arms is found to a few parts in ten thousand');
  assert.ok(Math.abs(b.M - BODIES.bodyB.vac) < off + 1e-6 || off < 0.002, `the double weighing is closer than the single (${Math.abs(b.M - 57.142).toFixed(4)} vs ${off.toFixed(4)})`);
  ok.push(`on the balance with unequal arms B weighs ${b.ML[0].toFixed(4)} g in one pan and ${b.MR[0].toFixed(4)} g in the other; the double weighing √(M₁M₂) = ${b.M.toFixed(4)} g, and the arms are in the ratio ${arms.value.toFixed(5)} (true ${(BALANCES.unequal.aL / BALANCES.unequal.aR).toFixed(5)})`);
}

/* ── 6 · Mistakes the sheet lists, each made on purpose ─────────────────────────────────────────── */
{
  /* loading a pan with the beam free */
  setup('standard'); get().setArrest('free'); get().advanceBy(3);
  const w0 = get().wearMg;
  get().toggleWeight('g1');
  assert.equal(get().message.key, 'jolt'); assert.equal(get().message.tone, 'bad');
  assert.ok(get().wearMg > w0 + 0.3, `the knife edges are damaged for good: wear ${w0} → ${get().wearMg.toFixed(2)} mg`);
  get().toggleWeight('g1'); get().setArrest('arrested');
  get().setArrest('half'); const w1 = get().wearMg; get().toggleWeight('g1');
  assert.equal(get().message.key, 'jolt-half'); assert.ok(get().wearMg - w1 > 0.05 && get().wearMg - w1 < 0.3, 'half-released: less harm, still some');
  get().toggleWeight('g1'); get().setArrest('arrested');
  const w2 = get().wearMg; get().toggleWeight('g1'); assert.equal(get().wearMg, w2, 'arrested: none'); get().toggleWeight('g1');
  /* fingers */
  get().setGrip('fingers'); get().toggleWeight('g10');
  assert.equal(get().message.key, 'grease'); assert.ok(get().box.grease.g10 > 0.1, 'the weight keeps the grease');
  get().toggleWeight('g10'); get().toggleWeight('g10'); assert.ok(get().box.grease.g10 > 0.3, 'each handling adds more');
  get().toggleWeight('g10');
  get().setBody('bodyB'); get().placeBody('L'); assert.equal(get().message.key, 'warm'); assert.ok(get().warm.bodyB > 0.5);
  get().advanceBy(900); assert.ok(get().warm.bodyB < 0.1, 'it cools');
  get().placeBody(null);
  ok.push('a pan changed with the beam free damages the knife edges (a smaller jolt half-raised, none arrested); fingers grease a weight for good and warm a body, which cools with a time constant of five minutes');
}

/* ── 7 · The series that are not clean ──────────────────────────────────────────────────────────── */
{
  const flagged = (prep, note, label) => {
    setup('standard'); prep();
    const row = series();
    assert.ok(new RegExp(note).test(row.note), `${label}: "${row.note}"`);
    return row;
  };
  fresh(); level();                                                         // case left open
  const open = series(); assert.ok(/case open/.test(open.note), `open case: "${open.note}"`);
  setup('standard'); get().setFootR(get().feet.R + 2);                      // tipped, not level
  assert.ok(/not level/.test(series().note), 'tilted');
  setup('standard');
  get().setArrest('free');
  get().notePoint(); get().notePoint(); get().notePoint(); get().notePoint(); get().notePoint();
  get().recordSeries();
  const rush = get().log.at(-1);
  assert.ok(/one side/.test(rush.note) && /moving/.test(rush.note), `noting at once: "${rush.note}"`);
  get().setArrest('arrested');
  setup('standard'); get().toggleWeight('g1');                              // 1 g: the pointer is on the stop
  get().setArrest('free'); get().advanceBy(60);
  for (let i = 0; i < 5; i += 1) get().notePoint();
  get().recordSeries();
  assert.ok(/off the scale/.test(get().log.at(-1).note), 'pointer off the scale');
  setup('standard'); get().setArrest('arrested'); get().notePoint();
  assert.equal(get().message.key, 'no-swing'); assert.equal(get().marks.length, 0, 'nothing is noted from an arrested beam');
  get().setArrest('free'); get().notePoint(); get().recordSeries();
  assert.equal(get().message.key, 'few', 'fewer than five points do not make a resting point');
  for (let i = 0; i < 6; i += 1) get().notePoint();
  assert.equal(get().marks.length, 5, 'five at most');
  void flagged;
  ok.push('a series is flagged in the notebook — taken with the case open, on a tilted base, with every point noted at once (one side, pointer moving), with the pointer off the scale; an arrested beam gives nothing to note; five turning points are asked for');
}

/* ── 8 · The notebook, the reveal, determinism ──────────────────────────────────────────────────── */
{
  setup('standard'); get().reveal();
  assert.equal(get().revealed, false, 'not before three resting points');
  assert.equal(get().message.key, 'reveal-early');
  series(); series(); series(); get().reveal(); assert.equal(get().revealed, true);
  assert.ok(get().analysis.summary.some((r) => r.actual !== undefined), 'true values exist to be shown');
  const run = () => { setup('sensitive'); series(); get().setBody('bodyC'); get().placeBody('R'); balanceBody('L'); series(); return JSON.stringify(get().log.map(({ id, ...r }) => r)); };
  assert.equal(run(), run(), 'the same actions give the same notebook');
  assert.ok(get().log.length === 2 && get().log[1].body === 'bodyC' && get().log[1].bodyPan === 'R', 'weights in the left pan, body C in the right');
  get().reset(); assert.equal(get().log.length, 2, 'a fresh bench keeps the notebook');
  assert.equal(get().wearMg, WEAR0, 'but the knife edges are new');
  ok.push('the true values are shown only after three resting points; the same actions give the same notebook, to the last digit; a fresh bench keeps the notebook but renews the knife edges');
}

/* ── 9 · The picture of time ────────────────────────────────────────────────────────────────────── */
{
  setup('standard'); get().setArrest('free'); get().advanceBy(30);
  const tr = get().traceSeries;
  assert.ok(Array.isArray(tr) && tr[0].points.length > 100, `the pointer's trace has ${tr[0].points.length} samples`);
  assert.equal(get().traceSeries, tr, 'and the same array until something is added');
  get().advanceBy(0.1); assert.equal(get().traceSeries, tr, 'between samples the reference does not change');
  const n = tr[0].points.length; get().advanceBy(2); assert.ok(get().traceSeries !== tr && get().traceSeries[0].points.length > n, 'new samples make a new array');
  get().setSpeed(0); const t0 = get().t; get().tick(1); assert.equal(get().t, t0, 'paused, time does not pass');
  get().setSpeed(8); get().tick(0.1); near(get().t - t0, 0.8, 1e-9, 'at ×8 a tenth of a second is 0.8 s of bench time'); get().tick(5); near(get().t - t0, 1.6, 1e-9, 'and a long frame is clamped');
  ok.push('the pointer\'s trace is a plot over time with a stable reference between samples; the bench runs at ×1–×8 or is paused, and a long frame cannot swallow a swing');
}

void CFG; void OPTICS;
console.log('\nXI-PHY-A05 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
