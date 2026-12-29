/**
 * verify.mjs — XII-PHY-A06 as a lab, not as a formula: a careful student, with the magnet that goes with the wire, finds the mains within the sheet's ±2.5 Hz of 50 on six benches, from every load,
 * the same from the graph's slope, with a driven frequency of 100 Hz and a divisor of 2 for the electromagnet; every way of working badly leaves its mark in the notebook and in the number: the
 * divisor that does not go with the magnet (the sheet's whole point: 100 Hz said for the mains), an electromagnet on a brass wire that cannot move at all, an iron wire in a horseshoe magnet
 * answering at both frequencies, the wire connected to the 230 V mains (it burns through), a magnet away from the middle or too little current (the rider only dances), the hanger left out, one side
 * only, an eye in one place, too few loads; the notebook shows the mains' real frequency and the wire's truth only after `reveal`; the graph is the student's table; the same seed is the same session.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useSonometerMains as store, reseed, wireMachine, driveMachine } from './engine/useSonometerMains.js';
import * as R from './robot.mjs';
import * as S from '../../../../shared/sonometer/physics.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const get = () => store.getState();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const keys = (a) => a.flags.map((f) => f.key);
const warns = (a) => a.flags.filter((f) => f.tone === 'warn').map((f) => f.key);
const SEEDS = [301, 302, 303, 304, 305, 306];

/* ── 1 · A careful student, six benches, both arrangements ──────────────────────────────────── */
{
  const worst = { pm: 0, em: 0, graph: 0, spread: 0, truth: 0 };
  for (const seed of SEEDS) {
    reseed(seed); const a = R.careful({}); get().reveal(); const t = get().analysis.truth;
    assert.equal(a.n, R.LOADS.brass.length, 'a row for every load'); assert.deepEqual(warns(a), [], `a careful student has no warnings (brass, seed ${seed}): ${keys(a)}`);
    near(a.mains, 50, 2.5, `brass + horseshoe: the mains within the sheet's ±2.5 Hz of 50 (seed ${seed})`); worst.pm = Math.max(worst.pm, Math.abs(a.mains - 50));
    near(a.fGraph, a.driven, 0.02 * a.driven, `the graph's slope gives the same frequency (seed ${seed})`); worst.graph = Math.max(worst.graph, Math.abs(a.fGraph / a.driven - 1));
    assert.ok(a.spread < 1.5, `the frequency from each load agrees (spread ${a.spread.toFixed(2)} %, seed ${seed})`); worst.spread = Math.max(worst.spread, a.spread);
    near(a.mains, t.mainsMean * Math.sqrt(t.mu / t.muMarked), 0.012 * 50, `the number is the mains times the wire's real/marked μ, to 1.2 % (seed ${seed})`); worst.truth = Math.max(worst.truth, Math.abs(a.mains / (t.mainsMean * Math.sqrt(t.mu / t.muMarked)) - 1));
    assert.ok(t.mainsMin > 49.5 && t.mainsMax < 50.5, `the grid stays within half a hertz of 50 (${t.mainsMin.toFixed(2)}–${t.mainsMax.toFixed(2)})`);
    reseed(seed); const b = R.careful({ wire: 'steel', driver: 'electromagnet' }); assert.deepEqual(warns(b), [], `a careful student has no warnings (steel, electromagnet, seed ${seed}): ${keys(b)}`);
    near(b.driven, 100, 5, `the electromagnet drives the wire at about 100 Hz (seed ${seed})`); near(b.mains, 50, 2.5, `steel + electromagnet, halved: the mains within ±2.5 Hz of 50 (seed ${seed})`); worst.em = Math.max(worst.em, Math.abs(b.mains - 50));
    assert.equal(b.mult, 2, 'the divisor is the student’s'); near(b.fGraph / 2, b.mains, 0.02 * b.mains, `the graph's slope gives the same mains frequency (seed ${seed})`);
  }
  ok.push(`a careful student comes within ${worst.pm.toFixed(2)} Hz (brass + horseshoe magnet) and ${worst.em.toFixed(2)} Hz (steel + electromagnet, driven at about 100 Hz and halved) of 50 on six benches, the graph's slope agreeing to ${(100 * worst.graph).toFixed(1)} % and each load to a spread of ${worst.spread.toFixed(2)} %; against the grid's real frequency the number is out only by the wire's real-against-marked μ (${(100 * worst.truth).toFixed(2)} % at worst), and no warning is raised.`);
}

/* ── 2 · The divisor, and the arrangements that do not go together ──────────────────────────── */
{
  reseed(311); const a = R.careful({ wire: 'steel', driver: 'electromagnet', mult: 1 });
  assert.ok(keys(a).includes('multiplier'), 'electromagnet with the divisor 1 raises the multiplier flag'); near(a.mains, 100, 5, 'and the mains comes out about 100 Hz');
  get().setMult(2); assert.ok(!keys(get().analysis).includes('multiplier') && Math.abs(get().analysis.mains - 50) < 2.5, 'changing the divisor to 2 clears the flag and gives 50 Hz (the notebook is re-read at once)');
  get().setMult(3); get().setMult('x'); get().setMult(NaN); assert.equal(get().mult, 2, 'a divisor that is not 1 or 2 is ignored');
  reseed(312); const b = R.careful({ mult: 2 }); assert.ok(keys(b).includes('multiplier') && /nothing to halve/.test(b.flags.find((f) => f.key === 'multiplier').text), 'a horseshoe magnet with the divisor 2 raises the flag'); near(b.mains, 25, 1.5, 'and the mains comes out about 25 Hz');
  reseed(313); R.careful({ loads: [0, 1], mult: 1 }); get().setDriver('electromagnet'); get().setWire('steel'); // a changed wire starts a new notebook
  assert.equal(get().rows.length, 0, 'a new wire starts a new notebook');
  reseed(314); get().setWire('steel'); get().setSpeed(1); get().setMult(1); R.careful({ wire: 'steel', driver: 'permanentMagnet', loads: [0], fresh: false, mult: 1 }); R.careful({ wire: 'steel', driver: 'electromagnet', loads: [1], fresh: false, mult: 1 });
  assert.ok(keys(get().analysis).includes('drivers'), 'rows taken with both magnets raise the "magnet changed" flag');
  ok.push('an electromagnet with a divisor of 1 says "100 Hz" for the mains and is flagged until the divisor is changed (the notebook is re-read at once); a horseshoe magnet with a divisor of 2 says 25 Hz and is flagged; only 1 and 2 are accepted; a changed magnet mid-notebook is flagged.');
}

/* ── 3 · The electromagnet on brass; the iron wire in the horseshoe magnet ──────────────────── */
{
  reseed(321); get().setWire('brass'); get().setSpeed(1); get().setSource('transformer'); get().setDriver('electromagnet'); get().setAmps(1); get().setMagnet(0.5); get().setMult(2); get().setLoad(1); get().tap();
  get().switchOn(); assert.equal(get().message?.key, 'no-pull', 'switching on an electromagnet under a brass wire says it does nothing');
  get().setSpan(0.4); get().advance(5); assert.equal(get().riderState, 'on', 'no rider is thrown');
  const w = R.sweep(+1, { from: 0.6, l0: 41.3 }); assert.equal(get().riderState, 'on', 'a sweep through the whole range does not throw a rider off a brass wire'); void w;
  get().record(); assert.ok(keys(get().analysis).includes('nopull'), 'a row taken with the electromagnet under brass raises the flag'); assert.match(get().analysis.table[0].note, /brass: not attracted/, 'and the table says why');
  reseed(322); get().setWire('steel'); get().setDriver('permanentMagnet'); get().setAmps(1); get().setMult(1); get().setLoad(3); get().oil(); get().tap(); get().centreRider(); get().switchOn();
  const hz = R.drivenHz(); const l1 = (S.resonantL(get().truth().P, 1, hz, get().truth().T, get().truth().mu) - get().hidden.edgeL - get().hidden.edgeR) * 100;
  assert.ok(l1 > 90, 'steel at 1 kg resonates at 50 Hz beyond the 90 cm bed'); const found = R.sweep(+1, { from: 0.6, l0: l1 / 2, riderAt: 0.5 });
  assert.equal(get().riderState, 'thrown', 'the rider on an iron wire in the horseshoe magnet is thrown at half that length, by the double-frequency pull'); near(found, l1 / 2, 0.5, 'at half the resonant length at 50 Hz'); get().record();
  assert.ok(keys(get().analysis).includes('mix') && keys(get().analysis).includes('doublef'), 'and the notebook says the wire answers at both frequencies and which one threw the rider'); get().reveal();
  assert.ok(get().analysis.truth.rows[0].notes.some((n) => /double-frequency/.test(n)), 'after reveal the row says it was the double-frequency response');
  ok.push('an electromagnet under a brass wire says it does nothing and throws no rider over the whole bed, the row says "brass: not attracted"; an iron wire in the horseshoe magnet is thrown at half the length (the pull at twice the mains) and the notebook says it answers at both frequencies and which one threw the rider.');
}

/* ── 4 · The wire connected to the mains ────────────────────────────────────────────────────── */
{
  reseed(331); get().setWire('brass'); get().setSpeed(1); get().setSource('mains'); get().setLoad(1); get().switchOn();
  assert.equal(wireMachine.state, 'burnt', 'a wire connected to the 230 V mains burns through'); assert.equal(get().message?.key, 'mains-direct'); assert.equal(get().supply, 'off', 'and the supply is off'); assert.equal(driveMachine.state, 'idle');
  get().setSource('transformer'); get().switchOn(); assert.equal(get().message?.key, 'burnt', 'a burnt wire cannot be driven'); assert.equal(get().supply, 'off');
  get().newWire(); assert.equal(wireMachine.state, 'sound', 'a new wire is sound'); get().switchOn(); assert.equal(get().supply, 'on', 'and goes on through the transformer');
  ok.push('a wire connected straight to the 230 V mains burns through (sonometer-wire: burnt, the supply goes off and says why), cannot be driven until a new wire is fitted, and then works through the transformer.');
}

/* ── 5 · Current, magnet position, rider ────────────────────────────────────────────────────── */
{
  const amp = (mx, am) => { reseed(341); get().setWire('brass'); get().setSpeed(1); get().setSource('transformer'); get().setDriver('permanentMagnet'); get().setMagnet(mx); get().setAmps(am); get().oil(); if (get().supply === 'off') get().switchOn(); get().setLoad(1); get().tap(); get().centreRider(); get().setSpan(R.resonantSpan(1)); get().advance(3); return { A: get().view.A, rider: get().riderState }; };
  const a1 = amp(0.5, 1); const a2 = amp(0.5, 0.3); const a3 = amp(0.5, 0.1); const a4 = amp(0.5, 2); const a5 = amp(0.1, 1); const a6 = amp(0.25, 1);
  assert.equal(a1.rider, 'thrown', 'one ampere at the middle throws the rider'); assert.equal(a2.rider, 'on', 'a third of that only makes it dance'); assert.ok(a2.A > S.A_HOP && a2.A < S.A_THROW, `the swing is between the dance and the throw (${(a2.A * 1000).toFixed(2)} mm)`);
  assert.ok(a3.A < S.A_HOP, `a tenth of an ampere does not move it (${(a3.A * 1000).toFixed(2)} mm)`); near(a4.A / a1.A, 2, 0.1, 'the swing is proportional to the current');
  assert.ok(a5.A < 0.4 * a1.A && a5.rider === 'on', 'a magnet a tenth of the way along drives little and does not throw it'); assert.ok(a6.A > 0.6 * a1.A && a6.A < a1.A, 'a quarter of the way drives less than the middle');
  ok.push(`at resonance the swing is proportional to the current (1 A ${(a1.A * 1000).toFixed(2)} mm, 2 A ${(a4.A * 1000).toFixed(2)} mm, 0.3 A ${(a2.A * 1000).toFixed(2)} mm: the rider dances, 0.1 A ${(a3.A * 1000).toFixed(2)} mm: nothing) and to where the magnet is (middle ${(a1.A * 1000).toFixed(2)}, quarter ${(a6.A * 1000).toFixed(2)}, tenth ${(a5.A * 1000).toFixed(2)} mm).`);
}

/* ── 6 · Working badly ──────────────────────────────────────────────────────────────────────── */
{
  reseed(351); const a = R.careful({ count: 'weights' });
  assert.ok(keys(a).includes('hanger'), 'the hanger left out raises the flag'); assert.ok(a.mains > 53 || a.mains < 47, `the mains comes out wrong by more than 3 Hz (${a.mains.toFixed(1)})`); assert.ok(a.spread > 3, `and the loads disagree (spread ${a.spread.toFixed(1)} %)`);
  reseed(352); const b = R.careful({ eye: 'fixed' }); assert.ok(keys(b).includes('parallax'), 'one eye position raises the parallax flag'); assert.ok(b.mains < 48.5, `the length reads long and the mains low (${b.mains.toFixed(2)})`);
  reseed(353); const c = R.careful({ both: false }); assert.ok(keys(c).includes('side'), 'one side only is noticed');
  reseed(354); const d = R.careful({ loads: [0, 1] }); assert.ok(keys(d).includes('few'), 'two loads raise "few"');
  reseed(355); R.careful({ loads: [1], magnetX: 0.2 }); assert.ok(keys(get().analysis).includes('magnet'), 'a magnet off the middle is noted');
  reseed(356); const e = R.careful({ oil: false, tap: false, loads: [0, 1, 2, 3] }); assert.ok(keys(e).includes('pulley'), 'a dry pulley, untapped, is noted');
  reseed(357); get().setWire('brass'); get().setSpeed(1); get().setSource('transformer'); get().setDriver('permanentMagnet'); get().setAmps(1); get().setLoad(2); get().tap(); get().switchOff(); get().setSpan(0.4); get().record(); assert.ok(keys(get().analysis).includes('silent'), 'a length read with the supply off is flagged');
  ok.push(`the hanger left out gives ${a.mains.toFixed(1)} Hz with the loads disagreeing by ${a.spread.toFixed(1)} % and the flag; one eye position gives ${b.mains.toFixed(1)} Hz (the length reads about 5 % long) and the flag; one side only, two loads, a magnet off the middle, a dry untapped pulley and a length read with the supply off are each noticed.`);
}

/* ── 7 · Truth gating, graph/table consistency, determinism, guards ─────────────────────────── */
{
  reseed(361); const a = R.careful({}); assert.equal(a.truth, null, 'the notebook shows no truth before reveal'); get().reveal(); const t = get().analysis.truth;
  assert.ok(t && t.rows.length === a.n && Number.isFinite(t.mainsMean) && t.d > 0.4 && t.d < 0.5, 'after reveal the truth is there, with a line per row'); assert.ok(t.rows.every((r) => r.notes.some((n) => /mm from the resonance/.test(n)) && r.notes.some((n) => /the mains was/.test(n))), 'each saying how far off the resonance it was and what the mains was');
  const pts = a.series[0].points; assert.equal(pts.length, a.n, 'the graph has a point per row'); pts.forEach(([x, l], i) => { near(x, Math.sqrt(a.rows[i].T), 1e-9, 'graph x is √T'); near(l, a.rows[i].lcm, 1e-9, 'graph y is the recorded length'); });
  assert.equal(a.table.length, a.n, 'the table has a row per recording'); near(Number(a.table[1].fd), a.rows[1].fd, 0.06, 'the table row shows the frequency from that load');
  const line = a.series[1].line; near(line[1][1] / line[1][0], a.slope, 1e-6, 'the line is drawn with the fitted slope');
  const run = (seed) => { reseed(seed); return R.careful({}).lines.map((l) => l.text).join('|'); }; assert.equal(run(371), run(371), 'the same seed is the same session'); assert.notEqual(run(371), run(372), 'a different seed is a different bench');
  get().setAmps(-5); assert.ok(get().amps >= 0.1 - 1e-9, `a negative current is not taken (${get().amps})`); get().setAmps(99); assert.ok(get().amps <= 2 + 1e-9, 'the rheostat is capped'); get().setAmps(NaN); assert.ok(Number.isFinite(get().amps), 'a current that is not a number is ignored');
  get().setMagnet(7); assert.ok(get().magnetX <= 0.95 + 1e-9, 'the magnet stays on the wire'); get().setMagnet(-3); assert.ok(get().magnetX >= 0.05 - 1e-9, 'and on the wire at the other end'); get().setMagnet(NaN); assert.ok(Number.isFinite(get().magnetX), 'a magnet position that is not a number is ignored'); get().setDriver('nonsense'); assert.ok(['permanentMagnet', 'electromagnet'].includes(get().driver), 'an unknown magnet is ignored'); get().setSource('nonsense'); assert.ok(['transformer', 'mains'].includes(get().source), 'an unknown supply is ignored');
  ok.push('the notebook shows the mains’ and the wire’s truth only after reveal, a line per row; the graph and table are the student’s rows; the line drawn has the fitted slope; the same seed is the same session; the current, magnet position, driver and supply are guarded.');
}

console.log(`\nXII-PHY-A06 VERIFIED\n${ok.map((s) => `  ✓ ${s}`).join('\n')}\n  ${ok.length} checks passed.`);
