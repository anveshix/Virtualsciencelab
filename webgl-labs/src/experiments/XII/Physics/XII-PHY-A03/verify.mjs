/**
 * verify.mjs — XII-PHY-A03, laws of combination of resistances on the metre bridge.
 *
 * The bridge's physics is the kit's (shared/circuit/verify.mjs and shared/bridge/verify.mjs hold the null, the end resistances, the box and the notebook's arithmetic to closed
 * forms). Here a student robot works the bench the way the sheet says — coil A, coil B, the two in series, the two in parallel, each wired lead by lead, the box chosen near what
 * is being measured, both ways round — and is held to the laws from its own notebook. Then each mistake is made on purpose and must change the numbers, or the notebook, as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { analyse, arrangementOf, PAIRS } from './engine/combination.js';
import { boxR, LEAD_R } from '../../../../shared/circuit/parts.js';
import { BOX, BR } from '../../../../shared/bridge/bridgeKit.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const f = (x, d = 2) => x.toFixed(d);
const L = (a, b) => ({ a, b });

/* ── 1. A careful student, on each pair of coils ────────────────────────────────────────────────── */
{
  const lines = []; const tol = [0.03, 0.03, 0.08];
  [0, 1, 2].forEach((pair) => {
    const a = R.careful({ pair }); const t = get().truth();
    rel(a.SA, t.aGap - 0.1, tol[pair], `pair ${pair + 1}: S of coil A (the coil and its two leads, less the tenth of an ohm that the box is more than it says)`);
    rel(a.SB, t.bGap - 0.1, tol[pair], `pair ${pair + 1}: S of coil B`);
    rel(a.Ss, t.seriesGap - 0.1, tol[pair], `pair ${pair + 1}: S of the series pair`);
    rel(a.Sp, t.parallelGap - 0.1, pair === 2 ? 0.1 : 0.045, `pair ${pair + 1}: S of the parallel pair`);
    assert.ok(a.Ss > Math.max(a.SA, a.SB) && a.Sp < Math.min(a.SA, a.SB), `pair ${pair + 1}: series is greater than each coil, parallel smaller than each`);
    assert.ok(Math.abs(a.diffSeries) < (pair === 2 ? 5 : 1.5) && Math.abs(a.diffParallel) < (pair === 2 ? 6 : 3.5), `pair ${pair + 1}: against the laws, series ${f(a.diffSeries, 1)} %, parallel ${f(a.diffParallel, 1)} %`);
    assert.ok(Object.values(a.groups).every((g) => g.byInterchange && g.n === 5), `pair ${pair + 1}: each arrangement was balanced both ways round, five readings`);
    if (pair < 2) assert.equal(a.flags.length, 0, `pair ${pair + 1}: a careful notebook has nothing flagged (${a.flags.join(' | ')})`);
    else assert.ok(a.flags.every((x) => /scatter/.test(x)), `pair 3 (a coil of 2.4 Ω, a pair of 1.5 Ω): nothing but the scatter that the box’s plugs make at such small resistances (${a.flags.join(' | ')})`);
    lines.push(`pair ${pair + 1}: series ${f(a.Ss)} against ${f(a.pSeries)} (${f(a.diffSeries, 1)} %), parallel ${f(a.Sp)} against ${f(a.pParallel)} (${f(a.diffParallel, 1)} %)`);
  });
  ok.push(`a careful student (each coil alone, series, parallel, the box chosen near what is measured, both ways round) finds the laws from the notebook to a percent or two — ${lines.join('; ')} — and the agreement is worst for the smallest resistances, where the box’s plugs and the leads are a larger part of what is measured`);
}

/* ── 2. The end resistances and the interchange ──────────────────────────────────────────────────── */
{
  /* with no noise at all: the null by the solver, S from it with the box as marked — on one side and then the other */
  const ideal = (arr, side, Rbox) => {
    R.rewire(R.bench(arr, side)); R.setBox(Rbox); get().setKey(true); get().setProt(false); get().pressJockey(true);
    let lo = 2; let hi = 98; for (let i = 0; i < 45; i += 1) { const m = (lo + hi) / 2; get().setPart('br', { x: m / 100 }); if (get().sol.cur['g:R'] > 0) hi = m; else lo = m; }
    const l = (lo + hi) / 2; get().pressJockey(false); get().setKey(false);
    return side === 'left' ? (Rbox * (100 - l)) / l : (Rbox * l) / (100 - l);
  };
  R.fresh(); get().setSupply(2); const alpha = BR.endL / (BR.Rw / 100); const beta = BR.endR / (BR.Rw / 100); const out = [];
  for (const [arr, Rbox, key] of [['parallel', 3, 'parallelGap'], ['A', 5, 'aGap'], ['series', 13, 'seriesGap']]) {
    const SL = ideal(arr, 'left', Rbox); const SR = ideal(arr, 'right', Rbox); const t = get().truth();
    const eff = (t[key] * Rbox) / (boxR(BOX, get().p.box.plugs) + 2 * LEAD_R);            // what the box as marked would give with nothing else wrong
    const split = (SL - SR) / ((SL + SR) / 2);
    near(split, (2 * (alpha - beta)) / 50, 0.0045, `${arr}: with R about S the two arrangements differ by 2(α − β)/50 = ${f((100 * 2 * (alpha - beta)) / 50, 2)} %, α and β being the end resistances in cm of wire (${f(100 * split, 2)} %)`);
    near((SL + SR) / 2 / eff, 1, 0.01, `${arr}: and the mean of the two is S to ${f(100 * Math.abs((SL + SR) / 2 / eff - 1), 2)} %`);
    assert.ok(Math.abs(SL / eff - 1) > 0.005 || Math.abs(SR / eff - 1) > 0.005, `${arr}: where either alone is ${f(100 * (SL / eff - 1), 1)} % and ${f(100 * (SR / eff - 1), 1)} % out`);
    out.push(`${arr} ${f(100 * split, 1)} %`);
  }
  const one = R.careful({ pair: 0, interchange: false });
  assert.ok(Object.values(one.groups).every((x) => !x.byInterchange) && one.flags.some((x) => /interchange/i.test(x)), 'one side only: the notebook says the end resistances are still in');
  near(one.groups.parallel.S, one.groups.parallel.SL, 1e-9, 'one side only: S is that side’s mean');
  ok.push(`the end resistances (${f(alpha, 2)} cm of wire at the left, ${f(beta, 2)} cm at the right) split the two arrangements by 2(α − β)/50 when R is about S — ${out.join(', ')} — and their mean is free of them; with one side only the notebook flags that they are still in`);
}

/* ── 3. What the leads make ───────────────────────────────────────────────────────────────────── */
{
  const cell = [L('bat.+', 'key.1'), L('key.2', 'br.L1'), L('br.R2', 'bat.-'), L('box.A', 'br.L2'), L('box.B', 'br.M1'), L('g.+', 'br.M2'), L('g.-', 'br.J')];
  const w = (...leads) => [...cell, ...leads.map(([a, b]) => L(a, b))];
  assert.deepEqual(arrangementOf(w(...R.unknownLeads('A', 'right').map((x) => x))), { arr: 'A', gap: 'right' }, 'coil A across the right gap');
  assert.deepEqual(arrangementOf(w(...R.unknownLeads('B', 'right'))), { arr: 'B', gap: 'right' }); assert.deepEqual(arrangementOf(w(...R.unknownLeads('series', 'right'))), { arr: 'series', gap: 'right' });
  assert.deepEqual(arrangementOf(w(...R.unknownLeads('parallel', 'right'))), { arr: 'parallel', gap: 'right' });
  assert.deepEqual(arrangementOf(w(['ca.A', 'br.M3'], ['ca.B', 'br.R1'], ['ca.A', 'ca.B'])), { arr: null, gap: null }, 'a lead across the coil short-circuits it: nothing the sheet names');
  assert.deepEqual(arrangementOf(w(['ca.A', 'br.M3'], ['cb.B', 'br.R1'])), { arr: null, gap: null }, 'two coils not joined to each other: nothing');
  assert.deepEqual(arrangementOf([...cell.slice(0, 3), ...cell.slice(5), ...[L('box.A', 'br.M3'), L('box.B', 'br.R1')], ...R.unknownLeads('parallel', 'left').map(([a, b]) => L(a, b))]), { arr: 'parallel', gap: 'left' }, 'with the box on the right the coils are in the left gap');
  assert.deepEqual(arrangementOf([]), { arr: null, gap: null });
  ok.push('the leads say what stands in a gap: coil A, coil B, series, parallel — in either gap — and a lead across a coil, or two coils not joined, is nothing the sheet names');
}

/* ── 4. Mistakes ──────────────────────────────────────────────────────────────────────────────── */
{
  /* the wrong heading */
  R.fresh(); R.rewire(R.bench('series', 'left')); get().setSupply(2); R.rest(); get().setLabel('A'); R.balance(13);
  const bad = get().rows.at(-1); assert.ok(bad.ok && bad.unknown === 'A' && bad.arr === 'series' && /written as A, but the leads make series/.test(bad.note), `the row says ${bad.note}`);
  assert.ok(get().analysis.flags.some((x) => /written as coil a, but the leads on the bench joined the coils series/i.test(x)), 'and so does the notebook');
  get().dropRow(); assert.equal(get().rows.length, 0, 'a struck-out row is gone'); assert.equal(get().analysis.flags.length, 0, 'and its flag with it');
  /* the same readings under the right heading, then parallel readings written as series: a series that is smaller than a coil cannot be */
  R.measure('A', { n: 3, m: 0 }); R.measure('B', { n: 3, m: 0 });
  R.rewire(R.bench('parallel', 'left')); get().setLabel('series'); R.balance(3); R.balance(2); R.balance(4);
  const an = get().analysis; assert.ok(an.flags.some((x) => /series combination cannot be smaller/.test(x)), 'parallel readings written as series: “a series combination cannot be smaller than one of its coils”');
  assert.ok(an.flags.some((x) => /written as series, but the leads on the bench joined the coils parallel/.test(x)));
  /* a coil shorted by a lead is in no gap and its row is not a balance */
  R.fresh(); R.rewire([...R.bench('A', 'left'), L('ca.A', 'ca.B')].map((l) => (Array.isArray(l) ? l : [l.a, l.b]))); get().setSupply(2); R.rest(); get().setLabel('A'); R.setBox(5); get().setKey(true); get().pressJockey(true); get().setJockey(40); get().advance(3); get().readBalance();
  const sh = get().rows.at(-1); assert.ok(!sh.ok && sh.S === null && /no coil, or no pair of coils/.test(sh.note), `a coil with a lead across it: ${sh.note}`);
  /* R left as it was for the single coil, for the series pair: the null goes near the end and the notebook says so */
  R.fresh(); get().setSupply(2); R.rewire(R.bench('series', 'left')); R.rest(); get().setLabel('series'); R.balance(5); R.balance(5); R.balance(5);
  const lo = get().rows.at(-1); assert.ok(lo.l < 30, `R = 5 Ω for a 13 Ω pair: l = ${lo.l} cm`); assert.ok(get().analysis.flags.some((x) => /nearer an end than 30 cm/.test(x)), 'flagged: choose R again so that the null falls near the middle');
  /* a hot wire, the heat of a long search at 4 V; and 6 V into a small R blows the 2 A fuse */
  R.fresh(); R.rewire(R.bench('parallel', 'left')); get().setSupply(4); R.rest(); get().setLabel('parallel'); R.setBox(3); get().setKey(true); get().pressJockey(true); get().setJockey(50); get().advance(120); get().readBalance();
  assert.ok(get().p.br.T > 80 && /hot/.test(get().rows.at(-1).note) && get().analysis.flags.some((x) => /hot/.test(x)), `two minutes at 4 V: the bridge wire is at ${get().p.br.T.toFixed(0)} °C, and the row and the notebook say so`);
  R.fresh(); R.rewire(R.bench('parallel', 'left')); get().setSupply(6); R.rest(); R.setBox(3); get().setKey(true); get().pressJockey(true); get().advance(5);
  assert.ok(get().incidents.some((i) => /overload-box/.test(i.key)) && get().incidents.some((i) => /overload-br/.test(i.key)), 'the box (rated 0.5 A) and the bridge wire (0.8 A) are told they are overloaded at once');
  get().advance(20); assert.ok(get().p.bat.blown && get().power === 'tripped', '6 V into a 3 Ω box and a 3 Ω pair with the 3 Ω bridge wire across them is 2.1 A: the 2 A fuse heats and blows within seconds, and the bench trips');
  ok.push('mistakes: a row written under the wrong heading is told what the leads made, and can be struck out; parallel readings written as series are flagged as impossible; a lead across a coil is no arrangement; R left at the single coil’s value for the pair puts the null near the end and is flagged; two minutes at 4 V heats the wire and is flagged, and 6 V into small resistances blows the fuse');
}

/* ── 5. The coils on the bench, and the notebook of each ─────────────────────────────────────────── */
{
  R.fresh(); get().setSupply(2); R.rewire(R.bench('A', 'left')); R.rest(); R.measure('A', { n: 3, m: 0 });
  const A1 = get().analysis.SA; assert.equal(get().rows.length, 3);
  get().setKey(true); get().setPair(1); assert.equal(get().pair, 0, 'the coils are changed only with the plug out'); assert.equal(get().message.key, 'key-first');
  get().setKey(false); get().setPair(1); assert.equal(get().pair, 1); near(get().p.ca.R, PAIRS[1].A, 1e-12, 'pair 2 is on the bench'); assert.equal(get().rows.length, 3, 'the rows stay');
  assert.ok(Number.isNaN(get().analysis.SA) && get().analysis.rows === 0, 'but the notebook comes to nothing for the coils now on the bench');
  R.measure('A', { n: 3, m: 0 }); rel(get().analysis.SA, PAIRS[1].A + 0.04 - 0.1, 0.03, 'and S of the new coil A is its own'); assert.equal(get().rows.length, 6);
  get().reset(); assert.equal(get().pair, 0, 'a fresh bench puts the first pair back'); assert.equal(get().rows.length, 6, 'and keeps the notebook'); near(get().analysis.SA, A1, 1e-9, 'which reads again as it did for the first pair');
  analyse({ rows: get().rows, zeroRows: get().zeroRows }, 0); near(analyse({ rows: get().rows, zeroRows: get().zeroRows }, 0).SA, get().analysis.SA, 1e-12, 'analysis is a function of the notebook and the pair');
  ok.push('the coils are changed only with the plug out; the rows written for another pair stay in the table, and what the notebook comes to follows the coils on the bench; a fresh bench puts the first pair back and the notebook reads as it did');
}

/* ── 6. Truth, rest of the needle, determinism ───────────────────────────────────────────────────── */
{
  R.fresh(); R.rewire(R.bench('A', 'left')); get().reveal(); assert.equal(get().revealed, false, 'the true values are not given before there are readings'); assert.equal(get().message.key, 'nothing-yet');
  get().setKey(true); get().pressJockey(true); get().setJockey(50); get().advance(3); get().readBalance();
  assert.ok(get().analysis.flags.some((x) => /rest position of the galvanometer needle was not noted/.test(x)), 'a notebook with no rest noted says so');
  get().readZeros(); assert.ok(get().analysis.flags.some((x) => /rest.*current flowing/.test(x)), 'a rest read with current flowing is not a rest');
  get().reveal(); assert.equal(get().revealed, true, 'asked for after a reading');
  const t = get().truth(); near(t.A, 4.74, 1e-12, 'the truth is the coils on the bench'); near(t.parallel, (4.74 * 8.23) / (4.74 + 8.23), 1e-9, 'and what the laws make of them'); near(t.parallelGap, ((4.74 + 0.04) * (8.23 + 0.04)) / (4.74 + 8.23 + 0.08), 1e-9, 'with the leads that join them');
  const run = () => { R.careful({ pair: 1 }); return JSON.stringify(get().rows.map((r) => [r.R, r.l, r.S, r.unknown])); };
  assert.equal(run(), run(), 'the same actions give the same notebook');
  ok.push('the true values are asked for only after readings; a rest not noted, or noted with current flowing, is flagged; the truth is the coils on the bench and the laws applied to them; the same actions give the same notebook');
}

console.log('XII-PHY-A03 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
