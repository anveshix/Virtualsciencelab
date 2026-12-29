/**
 * verify.mjs — XI-PHY-B08 as a lab, not as a formula: a careful student comes out within a percent of what the wire really is, and every way of working badly leaves its mark in the notebook
 * and in the number. A careful run over six benches (different wires, pulleys, bridge edges, forks tuned a little off) finds v within 1.5 %; the bridge approached from one side only is
 * short by half the thrown stretch and says so; a dry pulley leaves T = Mg(1 − φ) in the wire; an eye held in one place stretches every length by 5 % and says so; a thick wire does not keep
 * f × l constant; a fork struck on the bench is flagged; the second resonance is flagged as a harmonic; a row with nothing ringing, a load changed on the way, three forks, a bridge a few
 * millimetres off the peak are each flagged; the notebook shows the wire's truth only after `reveal`; the graph is the student's table; the same seed is the same session.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useSonometer as store, reseed } from './engine/useSonometer.js';
import * as R from './robot.mjs';
import * as S from '../../../../shared/sonometer/physics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const get = () => store.getState();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const keys = (a) => a.flags.map((f) => f.key);
const warns = (a) => a.flags.filter((f) => f.tone === 'warn').map((f) => f.key);
const SEEDS = [101, 102, 103, 104, 105, 106];
const fresh = (seed, wire = 'steel') => { reseed(seed); get().setWire(wire); get().setSpeed(1); };

/* ── 1 · A careful student, six benches ─────────────────────────────────────────────────────── */
{
  const errs = []; const prods = [];
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({}); get().reveal(); const t = get().analysis.truth;
    errs.push(Math.abs(a.v / t.v - 1)); prods.push(a.mean);
    assert.equal(a.n, 6, 'six forks, six rows'); assert.deepEqual(warns(a), [], `a careful student has no warnings (seed ${seed}): ${keys(a)}`);
    near(a.mean, t.flHalf, 0.02 * t.flHalf, `f × l is v/2 to 2 % of what the wire is (seed ${seed})`);
    near(a.mean, 5000, 0.07 * 5000, `and near the sheet’s 5000 Hz cm (seed ${seed})`);
    assert.ok(a.spread < 1.6, `the spread of f × l is small (${a.spread.toFixed(2)} %, seed ${seed})`);
    near(a.mu, t.mu, 0.04 * t.mu, `μ from v and T is the wire’s to 4 % (seed ${seed})`);
    assert.ok(Math.abs(t.mu / t.muMarked - 1) < 0.045, 'the wire is a little off its marked diameter, by a few percent in mass');
  }
  assert.ok(Math.max(...errs) < 0.015, `v within 1.5 % over six benches (worst ${(100 * Math.max(...errs)).toFixed(2)} %)`);
  ok.push(`a careful student (pad, both sides, oiled and tapped, eye over each edge) comes within ${(100 * Math.max(...errs)).toFixed(1)} % of the wire’s true wave speed on six benches, f × l between ${Math.min(...prods).toFixed(0)} and ${Math.max(...prods).toFixed(0)} Hz cm (v/2 within 2 %, the sheet’s 5000 within 7 %), μ within 4 %, spread under 1.6 %, with no warning in the notebook.`);
}

/* ── 2 · One side only, a dry pulley, the eye in one place ──────────────────────────────────── */
{
  let lows = 0; const devs = [];
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({ both: false }); assert.ok(keys(a).includes('side'), `from one side only the notebook says so (seed ${seed})`);
    const d = mean(get().rows.map((r) => r.hidden.dev)); devs.push(d); if (d < -0.3) lows += 1;
  }
  assert.equal(lows, SEEDS.length, `the bridge brought up from below is thrown short: the mean deviation is ${devs.map((d) => d.toFixed(2)).join(', ')} mm`);
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ oil: false, tap: false }); assert.ok(keys(a).includes('pulley'), 'a pulley neither oiled nor tapped is flagged');
    const r = get().rows[0].hidden; near(r.T / (r.mKg * S.G), 1 - get().hidden.phi, 1e-9, 'its tension is Mg(1 − φ)'); assert.ok(r.T < r.mKg * S.G, 'less than the weight');
    reseed(seed); R.careful({}); const q = get().rows[0].hidden; near(q.T / (q.mKg * S.G), 1, 1e-9, 'after a tap it is exactly Mg');
  }
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ eye: 'fixed' }); get().reveal(); const t = get().analysis.truth;
    assert.ok(keys(a).includes('parallax'), 'an eye kept in one place is flagged');
    const ratio = a.mean / t.flHalf; assert.ok(ratio > 1.035 && ratio < 1.07, `and every length reads 5 % long (f × l is ${((ratio - 1) * 100).toFixed(1)} % high, seed ${seed})`);
  }
  ok.push('brought up from one side the bridge is always thrown short (every bench, mean −0.3 mm or more) and the notebook says so; a pulley left dry leaves T = Mg(1 − φ) in the wire and is flagged, a tap leaves exactly Mg; an eye kept in one place reads every length 3.5–7 % long (the 5 % that an edge 2.4 cm high seen from 50 cm gives) and is flagged.');
}

/* ── 3 · A stiff wire, a hard strike, the second resonance ─────────────────────────────────── */
{
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ wire: 'steelThick' }); assert.ok(keys(a).includes('trend'), 'a thick wire: f × l is flagged as not constant');
    const rows = a.rows; const lo = rows.find((r) => r.hz === 256).prod; const hi = rows.find((r) => r.hz === 512).prod; assert.ok(hi / lo > 1.03 && hi / lo < 1.2, `f × l is ${((hi / lo - 1) * 100).toFixed(1)} % higher at 512 Hz than at 256 Hz on a thick wire`);
    near(a.mean, 3500, 400, 'and a thick wire’s constant is not 5000 at all (a different wire, a different v)');
  }
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ surface: 'bench', both: false }); assert.ok(keys(a).some((k) => k === 'bench' || k === 'overtone'), 'a hard strike is flagged');
    assert.ok(get().rows.every((r) => r.surface === 'bench'), 'every row remembers it was struck on the bench');
  }
  for (const seed of SEEDS.slice(0, 3)) {
    fresh(seed); get().oil(); get().tap(); get().setFork('f320'); get().centreRider(); get().setRider(0.25); get().strikeFork(); get().setSpan(R.resonantSpan('f320', 2)); get().advance(1.5); get().record();
    const a = get().analysis; assert.ok(keys(a).includes('harmonic'), 'the second resonance is flagged as a harmonic'); assert.equal(get().rows[0].hidden.mode, 2, 'two loops on the wire');
    assert.ok(a.mean / (S.FORKS.f320 * R.resonantSpan('f320', 1)) > 1.9 && a.mean / (S.FORKS.f320 * R.resonantSpan('f320', 1)) < 2.2, 'and f × l is twice what it should be');
  }
  ok.push('a thick wire shows f × l 3–20 % higher at 512 Hz than at 256 and is flagged (its constant is about 3500, not 5000); a fork struck on the bench is flagged in every row; the second resonance, found with the rider at the quarter point, records twice the length and is flagged as a harmonic with two loops.');
}

/* ── 4 · Slips of the notebook ──────────────────────────────────────────────────────────────── */
{
  fresh(7); get().record(); let a = get().analysis; assert.ok(keys(a).includes('silent'), 'a length recorded with no fork ringing is flagged'); assert.equal(get().rows[0].ringing, false);
  fresh(8); get().oil(); get().tap(); R.sweep(1); get().record(); get().setLoad(2); get().tap(); R.sweep(1); get().record(); a = get().analysis; assert.ok(keys(a).includes('tension'), 'a load changed on the way is flagged'); assert.ok(a.table[1].note.includes('kg'), 'and the table says which row had which load');
  assert.ok(warns(a).includes('tension'), 'it is a warning');
  fresh(9); get().oil(); get().tap(); const done = R.careful({ fresh: false, forks: ['f256', 'f320', 'f512'] }); assert.ok(keys(done).includes('few'), 'three forks: the sheet asks for four');
  fresh(10); get().oil(); get().tap(); R.careful({ fresh: false, forks: ['f256', 'f288', 'f320', 'f384'] }); get().setFork('f384'); get().centreRider(); get().strikeFork(); get().setSpan(R.resonantSpan('f384') + 0.4); get().advance(1.5); assert.equal(get().riderState, 'on'); get().record();
  a = get().analysis; assert.ok(keys(a).includes('offpeak'), 'a length 4 mm off the peak is flagged'); assert.ok(a.table[4].note.includes('rider not thrown'), 'and the row says the rider was not thrown');
  ok.push('a length recorded with no fork ringing, a load changed between rows (a warning, with the kilograms in the table), three forks, and a bridge 4 mm off the peak with the rider still on the wire are each flagged by the notebook.');
}

/* ── 5 · Truth, the graph, the notebook as a whole ──────────────────────────────────────────── */
{
  reseed(21); const a = R.careful({}); assert.equal(a.truth, null, 'before reveal the wire’s truth is not there'); get().reveal(); const t = get().analysis.truth;
  assert.ok(t && t.rows.length === a.n, 'after it, every row has its deviation from the resonance'); near(t.T, get().rows[0].hidden.T, 1e-9, 'the tension is the real one');
  near(t.v, Math.sqrt(t.T / t.mu), 0.002 * t.v, 'v is √(T/μ) of the real wire'); assert.ok(t.muMarked > 0 && t.dMarked === 0.4, 'the marked diameter is on the reel');
  assert.ok(t.rows.every((r) => Math.abs(r.dev) < 1.5), 'a careful student’s lengths are within 1.5 mm of the resonance');
  const g = get().analysis; assert.equal(g.series[0].points.length, g.n, 'the graph has a point for every row'); const [p0, p1] = g.series[1].line; near(p0[0], 0, 0, 'the line starts at the origin'); near(p1[1] / p1[0], g.slope, 1e-9, 'with the fitted slope');
  assert.ok(g.series[0].points.every((p) => p[0] > 0 && p[1] > 0)); near(g.table[0].prod, (S.FORKS.f256 * get().rows[0].lcm).toFixed(0), 1, 'f × l in the table is the fork times the length written down');
  const n = get().rows.length; get().dropRow(); assert.equal(get().rows.length, n - 1); assert.equal(get().analysis.n, n - 1, 'dropping the last row changes the result'); get().clearRows(); assert.equal(get().analysis.empty, true); assert.equal(get().revealed, false);
  reseed(21); R.careful({}); const l1 = get().analysis.lines.map((l) => l.text).join('|'); reseed(21); R.careful({}); assert.equal(get().analysis.lines.map((l) => l.text).join('|'), l1, 'the same seed and the same session give the same result');
  const bench0 = get().bench; get().setWire('brass'); assert.equal(get().rows.length, 0, 'another wire: the notebook starts again'); assert.equal(get().bench, bench0 + 1);
  get().setLoad(7); get().addWeight(); assert.equal(get().message.key, 'all-on'); get().setLoad(0); get().removeWeight(); assert.equal(get().message.key, 'none-on');
  get().reveal(); assert.equal(get().message.key, 'nothing-yet', 'nothing to reveal with an empty notebook');
  fresh(22); get().setFork('f288'); get().strikeFork(); assert.equal(get().message.key, 'struck'); get().setSurface('bench'); get().strikeFork(); assert.equal(get().message.key, 'bench-strike');
  ok.push('the wire’s truth is null before reveal and, after it, carries the real tension, v = √(T/μ), the marked diameter and every row’s deviation (a careful student’s are within 1.5 mm); the graph holds one point per row and a line through the origin with the fitted slope; dropping a row and clearing the notebook change the result; the same seed is the same session; another wire starts the notebook again; guards on the weights and on revealing an empty notebook; the two strikes say what they are.');
}

/* ── 6 · The law itself, through the bench ──────────────────────────────────────────────────── */
{
  fresh(31); get().oil(); get().tap(); get().setFork('f256'); const l1 = R.resonantSpan('f256');
  get().setLoad(7); get().tap(); const l4 = R.resonantSpan('f256'); near(l4 / l1, 2, 0.02, 'four times the load, twice the resonant length (l ∝ √T)');
  fresh(32); get().oil(); get().tap(); get().setFork('f320'); const edges = get().hidden.edgeL + get().hidden.edgeR; assert.ok(edges > 0 && edges < 0.003, 'the bridges’ edges add a fraction of a millimetre each to the vibrating length');
  get().centreRider(); get().strikeFork(); get().setSpan(R.resonantSpan('f320')); get().advance(1.5); get().record(); const row = get().rows[0];
  near(row.lcm, get().span * 100, 0.12, 'the length written down is the span between the bridges, read to half a millimetre'); assert.equal(row.rider, 'thrown');
  ok.push('l ∝ √T through the bench (four times the load, twice the length, to 2 %); the vibrating length is the span plus a fraction of a millimetre at each edge, and the length written down is the span read from the scale to better than 1.2 mm.');
}

console.log('XI-PHY-B08 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
