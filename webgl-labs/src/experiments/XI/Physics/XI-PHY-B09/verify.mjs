/**
 * verify.mjs — XI-PHY-B09 as a lab, not as a formula: a careful student, with the hanger counted, comes out within a few percent of what the wire really is (l/√T, the exponent of the law
 * at one half, μ from the slope, a fourfold load doubling the length) on six benches; every way of working badly leaves its mark in the notebook and in the number: the hanger left out bends
 * the graph and moves the line off the origin, a wire loaded past its elastic limit creeps and is flagged (brass at 8 kg), a thick wire is long at the lightest loads, one side only, a dry
 * pulley (the tension is Mg(1 − φ) going up and Mg(1 + φ) coming down), a fork changed on the way, too few loads or too narrow a range, a silent fork, a harmonic, a bench strike, an eye in one
 * place; the notebook shows the wire's truth only after `reveal`; the graph is the student's table; the same seed is the same session.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useSonometerTension as store, reseed } from './engine/useSonometerTension.js';
import * as R from './robot.mjs';
import * as S from '../../../../shared/sonometer/physics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const get = () => store.getState();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const keys = (a) => a.flags.map((f) => f.key);
const warns = (a) => a.flags.filter((f) => f.tone === 'warn').map((f) => f.key);
const SEEDS = [201, 202, 203, 204, 205, 206];
const fresh = (seed, wire = 'steel') => { reseed(seed); get().setWire(wire); get().setSpeed(1); get().setFork('f256'); get().setCount('both'); };

/* ── 1 · A careful student, six benches ─────────────────────────────────────────────────────── */
{
  const worst = { slope: 0, mu: 0, p: 0, quad: 0 };
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({}); get().reveal(); const t = get().analysis.truth;
    assert.equal(a.n, R.LOADS.length, 'a row for every load'); assert.deepEqual(warns(a), [], `a careful student has no warnings (seed ${seed}): ${keys(a)}`);
    const e1 = Math.abs(a.slope / t.slope - 1); worst.slope = Math.max(worst.slope, e1); assert.ok(e1 < 0.02, `the slope of l against √T is the wire’s l/√T to 2 % (seed ${seed}: ${(100 * e1).toFixed(2)} %)`);
    const e2 = Math.abs(a.mu / t.mu - 1); worst.mu = Math.max(worst.mu, e2); assert.ok(e2 < 0.05, `μ from the slope is the wire’s to 5 % (seed ${seed}: ${(100 * e2).toFixed(2)} %)`);
    const p = a.expo; worst.p = Math.max(worst.p, Math.abs(p - 0.5)); assert.ok(Math.abs(p - 0.5) < 0.02, `the exponent from the logarithms is ½ to 0.02 (seed ${seed}: ${p.toFixed(3)})`);
    const q = a.lines.find((l) => l.key === 'quad'); assert.ok(q, 'a fourfold load is among the rows'); const x = Number(q.text.match(/went ×([\d.]+)/)[1]); worst.quad = Math.max(worst.quad, Math.abs(x / 2 - 1)); assert.ok(Math.abs(x / 2 - 1) < 0.03, `four times the load, twice the length to 3 % (seed ${seed}: ×${x})`);
    near(a.ratio, 6.24, 0.4, `l/√T is the sheet’s 6.24 ± 0.4 cm/√N (seed ${seed})`); assert.ok(a.spread < 1.5, `spread of l/√T ${a.spread.toFixed(2)} %`);
    near(a.fit.intercept, 0, 0.5, `the line cuts the l axis at the origin to half a centimetre (seed ${seed})`);
  }
  ok.push(`a careful student (one fork, hanger counted, pad, both sides, oiled and tapped) comes within ${(100 * worst.slope).toFixed(1)} % of the wire’s true l/√T, ${(100 * worst.mu).toFixed(1)} % of its μ, with the exponent ½ to ±${worst.p.toFixed(3)} and a fourfold load doubling the length to ${(100 * worst.quad).toFixed(1)} %, on six benches — the sheet’s 6.24 ± 0.4 cm/√N every time, the line through the origin, and no warning in the notebook.`);
}

/* ── 2 · The hanger, the elastic limit, the stiff wire ──────────────────────────────────────── */
{
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ count: 'weights' }); assert.ok(keys(a).includes('hanger'), 'the hanger left out is flagged'); assert.ok(warns(a).includes('hanger'), 'as a warning');
    assert.ok(a.fit.intercept > 2 && a.expo < 0.45, `the line misses the origin (cuts the l axis at ${a.fit.intercept.toFixed(1)} cm) and the exponent falls to ${a.expo.toFixed(2)}`); assert.ok(a.spread > 5, `l/√T is not constant (spread ${a.spread.toFixed(1)} %)`);
    get().reveal(); assert.ok(get().analysis.truth.rows.every((r) => r.notes.some((n) => /hanger/.test(n))), 'after reveal every row says what the hanger really weighed');
    assert.ok(get().rows.every((r) => !r.counted), 'every row remembers the hanger was not counted');
  }
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({ wire: 'brass' }); assert.ok(keys(a).includes('stretched'), `brass loaded to 8 kg stretches (seed ${seed})`); assert.equal(get().wireState, 'stretched'); assert.equal(get().machines().wire, 'stretched');
    const Ty = get().truth().P.Ty / S.G; assert.ok(Ty < 8, `its elastic limit (${Ty.toFixed(2)} kg) is below the sheet’s 8 kg`);
    get().reveal(); const rows = get().analysis.truth.rows; assert.ok(/creeping/.test(rows.at(-1).notes.join(';')), 'the last row says the wire was creeping');
  }
  reseed(SEEDS[0]); R.careful({ wire: 'steel' }); const Tys = SEEDS.map((sd) => { reseed(sd); get().setWire('steel'); return get().truth().P.Ty / S.G; }); assert.ok(Math.min(...Tys) > 7.5 && Math.max(...Tys) < 9.2, `steel’s elastic limit is near the sheet’s 8 kg: ${Tys.map((x) => x.toFixed(2)).join(', ')} kg`);
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({ wire: 'steelThick' }); assert.ok(keys(a).includes('trend'), `a thick wire: l/√T is long at the lightest load (seed ${seed})`);
    const r0 = a.rows[0].ratio; const r6 = a.rows.at(-1).ratio; assert.ok(r0 / r6 > 1.05, `${((r0 / r6 - 1) * 100).toFixed(1)} % higher at 0.5 kg than at 8 kg`);
  }
  /* creep: after yield the resonance drifts to a longer length while the load stays */
  fresh(7, 'brass'); get().setLoad(15); get().tap(); const l1 = R.resonantSpan('f256'); get().advance(60); const l2 = R.resonantSpan('f256'); assert.ok(l2 > l1 + 0.05, `a wire creeping past its limit lengthens its resonance: ${l1.toFixed(2)} → ${l2.toFixed(2)} cm`);
  get().newWire(); assert.equal(get().wireState, 'sound'); assert.equal(get().creep, 0);
  ok.push('the hanger left out is a warning, moves the line off the origin (more than 2 cm on the l axis) and drops the exponent below 0.45; brass at 8 kg always passes its elastic limit (about 6.8 kg), creeps, is flagged and has its machine in `stretched`, with its resonance drifting longer while the load stays, until a new wire is fitted; steel’s limit is near 8 kg on every bench; a thick wire is 5 % or more long at 0.5 kg than at 8 kg and the notebook says why.');
}

/* ── 3 · Pulley, side, fork, loads, strike, eye ─────────────────────────────────────────────── */
{
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ oil: false, tap: false }); assert.ok(keys(a).includes('pulley'), 'a pulley neither oiled nor tapped is flagged'); const up = get().rows.filter((r) => r.nW > 0 && r.hidden.pulley === 'up');
    assert.ok(up.length >= 5 && up.every((r) => r.hidden.T < r.hidden.mKg * S.G), 'weights put on leave the tension below the weight');
    reseed(seed); R.careful({ oil: false, tap: false, loads: [...R.LOADS].reverse() }); const down = get().rows.filter((r) => r.hidden.pulley === 'down'); assert.ok(down.length >= 5 && down.every((r) => r.hidden.T > r.hidden.mKg * S.G), 'weights taken off leave it above');
    reseed(seed); R.careful({}); assert.ok(get().rows.every((r) => Math.abs(r.hidden.T / (r.hidden.mKg * S.G) - 1) < 1e-9), 'tapped, it is exactly the weight');
  }
  for (const seed of SEEDS.slice(0, 3)) { reseed(seed); const a = R.careful({ both: false }); assert.ok(keys(a).includes('side')); assert.ok(mean(get().rows.map((r) => r.hidden.dev)) < -0.3, 'brought up from below the bridge is thrown short'); }
  for (const seed of SEEDS.slice(0, 3)) {
    reseed(seed); const a = R.careful({ eye: 'fixed' }); get().reveal(); const t = get().analysis.truth; assert.ok(keys(a).includes('parallax')); const ratio = a.slope / t.slope; assert.ok(ratio > 1.035 && ratio < 1.07, `an eye in one place reads every length 5 % long (${((ratio - 1) * 100).toFixed(1)} %)`);
    reseed(seed); const b = R.careful({ surface: 'bench', both: false }); assert.ok(keys(b).some((k) => k === 'bench' || k === 'overtone'), 'a bench strike is flagged');
  }
  fresh(8); get().oil(); R.careful({ fresh: false, loads: [1, 3, 5, 8] }); get().setFork('f320'); get().setLoad(11); get().tap(); R.sweep(+1); get().record(); const forkRun = get().analysis; assert.ok(warns(forkRun).includes('forks'), 'a fork changed on the way is a warning');
  fresh(9); get().oil(); let a = R.careful({ fresh: false, loads: [1, 3, 5] }); assert.ok(keys(a).includes('few'), 'three loads: the sheet asks for five'); assert.ok(keys(a).includes('range'), 'and 1 kg to 3 kg is not a fourfold range');
  fresh(10); get().record(); a = get().analysis; assert.ok(keys(a).includes('silent'), 'a length recorded with no fork ringing is flagged');
  fresh(11); get().oil(); get().tap(); get().setFork('f320'); get().setRider(0.25); get().strikeFork(); get().setSpan(R.resonantSpan('f320', 2)); get().advance(2); get().record(); a = get().analysis; assert.ok(keys(a).includes('harmonic'), 'the second resonance is flagged'); assert.equal(get().rows[0].hidden.mode, 2);
  ok.push('a dry pulley leaves the tension under the weight when weights go on and over it when they come off, exactly the weight after a tap, and is flagged; one side only is short by half the thrown stretch and flagged; an eye in one place reads every length 3.5–7 % long; a bench strike, a fork changed on the way (a warning), three loads or a range under fourfold, a silent fork and the second resonance are each flagged.');
}

/* ── 4 · Truth, graph, count, notebook ──────────────────────────────────────────────────────── */
{
  reseed(21); const a = R.careful({}); assert.equal(a.truth, null, 'before reveal the wire’s truth is not there'); get().reveal(); const t = get().analysis.truth;
  assert.ok(t && t.rows.length === a.n); near(t.slope, 100 / (2 * S.FORKS.f256 * (1 + get().hidden.forkErr.f256) * Math.sqrt(t.mu)), 1e-9, 'the true l/√T is 1/(2f√μ)'); assert.ok(t.hanger > 495 && t.hanger < 505, 'the hanger weighs about 500 g, to a gram or so');
  near(t.yieldKg, t.Ty / S.G, 1e-12, 'the yield load is Ty/g'); assert.ok(t.rows.every((r) => Math.abs(r.dev) < 1.5), 'a careful student’s lengths are within 1.5 mm of the resonance');
  const g = get().analysis; assert.equal(g.series[0].points.length, g.n, 'one point per load'); const [p0, p1] = g.series[1].line; near(p0[0], 0, 0); near(p1[1] / p1[0], g.slope, 1e-9, 'a line through the origin with the fitted slope');
  assert.ok(g.table.every((r, i) => Math.abs(Number(r.T) - Number(r.M) * S.G) < 0.011 && Math.abs(Number(r.x) - Math.sqrt(Number(r.T))) < 0.006), 'T = Mg and √T in the table follow from the mass written down');
  assert.ok(get().rows.every((r) => r.counted), 'with the hanger counted every row says so'); near(Number(g.table[0].M), 0.5, 1e-9, 'the lightest load is the hanger alone: 0.5 kg'); near(Number(g.table.at(-1).M), 8, 1e-9, 'the heaviest is 8 kg');
  const n = get().rows.length; get().dropRow(); assert.equal(get().analysis.n, n - 1); get().clearRows(); assert.equal(get().analysis.empty, true); assert.equal(get().revealed, false);
  reseed(21); R.careful({}); const l1 = get().analysis.lines.map((l) => l.text).join('|'); reseed(21); R.careful({}); assert.equal(get().analysis.lines.map((l) => l.text).join('|'), l1, 'the same seed and the same session give the same result');
  const bench0 = get().bench; get().setWire('brass'); assert.equal(get().rows.length, 0); assert.equal(get().bench, bench0 + 1);
  get().setLoad(15); get().addWeight(); assert.equal(get().message.key, 'all-on'); get().setLoad(0); get().removeWeight(); assert.equal(get().message.key, 'none-on'); get().reveal(); assert.equal(get().message.key, 'nothing-yet');
  fresh(31); get().oil(); get().tap(); get().setCount('weights'); get().setLoad(0); get().record(); assert.equal(get().analysis.table[0].M, '0.00', 'with no weights and the hanger not counted the mass written down is nothing'); assert.equal(get().analysis.lines[0].key, 'ratio');
  ok.push('before reveal the truth is null; after, it carries 1/(2f√μ), the hanger’s real weight (500 ± 5 g), the yield load and each row’s deviation (a careful student’s within 1.5 mm); the graph has a point per load and a line through the origin with the fitted slope; T = Mg and √T in the table follow from the mass written down, 0.5 kg to 8 kg; dropping, clearing, a new wire, the weight guards, an empty notebook and an unweighted hanger behave; the same seed is the same session.');
}

console.log('XI-PHY-B09 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
