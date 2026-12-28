/**
 * verify.mjs — XII-PHY-A01, the resistivity of a wire.
 *
 * The circuit's physics is the kit's (shared/circuit/verify.mjs holds the solver, the meters and the parts to closed forms). Here a student robot works the bench the way the
 * sheet says — wires it, finds the zero of each meter and of the screw gauge, reads four places and two turns, reads the board, takes six pairs of I and V with the plug out
 * between them — and is held to the resistivity of each wire. Then each mistake the sheet lists is made on purpose and must change the numbers, or the bench, as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { WIRES, GAUGE_ZERO_MM, CLAMP_MM, L_TRUE } from '../../../../shared/circuit/wireKit.js';
import { analyse, EMPTY_ANALYSIS } from './engine/resistivity.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const notebook = () => ({ rows: get().rows, zeroRows: get().zeroRows, gaugeRows: get().gaugeRows, lengthRows: get().lengthRows });

/* ── 1. A careful student finds each wire's resistivity ─────────────────────────────────────── */
{
  const found = {};
  for (const id of ['constantan', 'manganin', 'nichrome']) {
    const a = R.careful({ wire: id });
    found[id] = a;
    rel(a.rho, WIRES[id].rho, 0.06, `${id}: ρ from the notebook`);
    rel(a.R, (WIRES[id].rho * L_TRUE) / (Math.PI * WIRES[id].d ** 2 / 4), 0.025, `${id}: R from the slope of V against I`);
    near(a.Dmm, WIRES[id].d * 1000, 0.012, `${id}: D`);
    near(a.L, L_TRUE * 1000, 1.2, `${id}: L`);
    near(a.zeroG, GAUGE_ZERO_MM - 0.006, 0.011, `${id}: the gauge's zero error as read`);
    assert.equal(a.used, 6, `${id}: six points in the fit`); assert.deepEqual(a.flags, [], `${id}: a clean notebook has nothing flagged`);
    assert.ok(a.series[0].points.length === 6 && a.series[0].line.length === 2, 'the plot has the points and the fitted line');
  }
  ok.push(`a careful student, working the sheet through the same store the interface drives, finds ρ to ${['constantan', 'manganin', 'nichrome'].map((k) => `${(100 * (found[k].rho / WIRES[k].rho - 1)).toFixed(1)} %`).join(', ')} for constantan, manganin and nichrome — from the notebook alone: V against I is a straight line through the origin, D is 0.01 mm-quantised, L is read from the board`);
}

/* ── 2. Leave a step out and the number is wrong in the way the physics says ─────────────────────── */
{
  R.careful(); const truth = WIRES.constantan.rho; const nb = notebook(); const good = analyse(nb, 'constantan');
  const noGaugeZero = analyse({ ...nb, gaugeRows: nb.gaugeRows.filter((r) => r.kind !== 'zero') }, 'constantan');
  rel(noGaugeZero.Dmm, good.Dmm + good.zeroG, 1e-9, 'without the zero error, D is the raw mean');
  assert.ok(noGaugeZero.rho / good.rho > 1.12, `forgetting the gauge's zero error (+0.04 mm on 0.315 mm) puts ρ ${(100 * (noGaugeZero.rho / good.rho - 1)).toFixed(0)} % too high`);
  assert.ok(noGaugeZero.flags.some((f) => /zero error of the screw gauge/.test(f)), 'and the notebook says it was not found');
  const noMeterZero = analyse({ ...nb, zeroRows: [] }, 'constantan');
  assert.ok(noMeterZero.flags.some((f) => /zero error of a meter/.test(f)), 'forgetting the meters’ zeros is flagged');
  rel(noMeterZero.R, good.R, 0.06, 'the slope hardly cares about a zero error in I and V (the line is shifted, not tilted)');
  assert.ok(Math.abs(noMeterZero.Rmean / good.Rmean - 1) > Math.abs(noMeterZero.R / good.R - 1), 'while the mean of V/I, point by point, does care');
  const noLength = analyse({ ...nb, lengthRows: [] }, 'constantan'); assert.ok(Number.isNaN(noLength.rho), 'without a length there is no ρ');
  assert.equal(analyse({ rows: [], zeroRows: [], gaugeRows: [], lengthRows: [] }, 'constantan').used, EMPTY_ANALYSIS.used, 'an empty notebook comes to nothing');
  void truth;
  ok.push(`leaving a step out is felt: without the gauge's zero error ρ is ${(100 * (noGaugeZero.rho / good.rho - 1)).toFixed(0)} % high; without the meters' zeros the slope is untouched (±6 %) but the point-by-point V/I is not; each omission is flagged in the notebook, and no length means no ρ`);
}

/* ── 3. Heating: the hot wire is a different resistor ───────────────────────────────────────────── */
{
  const cool = R.careful({ wire: 'nichrome' });
  R.fresh(); R.wireUp(); get().setWire('nichrome'); get().setAmRange(1); get().setVmRange(1); R.zeros(); R.gauge(); R.lengths(); get().setSupply(9);
  /* the careless student leaves the plug in while turning the rheostat down, and reads as it comes */
  get().setKey(true);
  for (const x of [0.12, 0.08, 0.05, 0.02, 0.0]) { get().setSlider(x); R.settle(25); get().readMeters(); }
  const hot = get().analysis; const rows = get().rows;
  const T = rows.map((r) => r.truth.T);
  assert.ok(T.at(-1) > T[0] + 60 && T.at(-1) > 150, `the wire warms from ${T[0].toFixed(0)} to ${T.at(-1).toFixed(0)} °C with the plug left in`);
  const w = WIRES.nichrome; const A = Math.PI * w.d ** 2 / 4;
  const Rtrue20 = (w.rho * L_TRUE) / A; const last = rows.at(-1).truth;
  const hotR = last.V / last.I; near(hotR / Rtrue20, 1 + w.alpha * (T.at(-1) - 20), 0.012, 'the last row’s V/I is R₂₀ (1 + α ΔT), as it should be');
  assert.ok(rows.at(-1).warm && /hot to the touch/.test(rows.at(-1).note), `the row says the wire was hot to the touch (“${rows.at(-1).note}”)`);
  assert.ok(hot.flags.some((f) => /warm or hot/.test(f)), 'and the notebook says its resistance had risen');
  assert.equal(cool.flags.length, 0, 'while the careful nichrome notebook is clean');
  /* a thin wire in still air does not reach the temperature a linear law would give: it radiates */
  R.fresh(); R.wireUp(); get().setSupply(9); get().setSlider(0); get().setAmRange(1); get().setKey(true); R.settle(150);
  const Tc = get().p.w.T; const P = get().sol.cur['w:W'] ** 2 * (WIRES.constantan.rho * L_TRUE) / (Math.PI * WIRES.constantan.d ** 2 / 4);
  const linear = 25 + P / (WIRES.constantan.h * Math.PI * WIRES.constantan.d * L_TRUE);
  assert.ok(Tc > 200 && Tc < 0.9 * linear, `constantan at 9 V and no rheostat reaches ${Tc.toFixed(0)} °C, well under the ${linear.toFixed(0)} °C a linear loss law gives: radiation takes a share`);
  ok.push(`heating: left in circuit the nichrome wire warms from ${T[0].toFixed(0)} to ${T.at(-1).toFixed(0)} °C, its V/I follows R₂₀(1 + αΔT) (${(100 * (hotR / Rtrue20 - 1)).toFixed(1)} % up), the row says "hot to the touch" and the notebook flags it; the careful notebook is clean; a bare wire at 9 V reaches ${Tc.toFixed(0)} °C, not the ${linear.toFixed(0)} °C of a linear law (it radiates)`);
}

/* ── 4. Wiring mistakes: each does what the circuit says ────────────────────────────────────────── */
{
  /* the voltmeter in series */
  R.fresh(); R.wireUp([['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'vm.+'], ['vm.-', 'w.A'], ['w.B', 'bat.-'], ['am.+', 'w.A'], ['am.-', 'w.B']]);
  get().setSupply(6); get().setSlider(0.2); get().setVmRange(0); get().setKey(true); R.settle(6);
  const v = get().readDial('vm');
  assert.ok(get().sol.cur['w:W'] < 1e-3, 'a voltmeter in series passes under a milliampere');
  near(v.value, 3.0, 0.5, 'and has nearly all the voltage across itself (needle at the stop of its 3 V range)'); assert.equal(v.stop, 'high', 'against the right-hand stop');
  const s1 = get().sol.cur['am:R'];
  ok.push(`a voltmeter in series: ${(get().sol.cur['w:W'] * 1000).toFixed(2)} mA flows, the voltmeter has the supply across it (needle ${v.stop === 'high' ? 'on the stop' : v.div.toFixed(1)}), the ammeter across the wire reads ${(s1 * 1000).toFixed(2)} mA`);

  /* the rheostat wired A and B: the slider does nothing */
  R.fresh(); R.wireUp([['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.B', 'am.+'], ['am.-', 'w.A'], ['w.B', 'bat.-'], ['vm.+', 'w.A'], ['vm.-', 'w.B']]);
  get().setSupply(9); get().setKey(true); get().setSlider(0.05); R.settle(3); const i1 = get().sol.cur['w:W']; get().setSlider(0.95); R.settle(3); const i2 = get().sol.cur['w:W'];
  near(i1 / i2, 1, 1e-3, 'rheostat on A and B: the slider does nothing');
  /* the right way, A and the slider: it does */
  R.fresh(); R.wireUp(); get().setSupply(9); get().setKey(true); get().setSlider(0.05); R.settle(3); const j1 = get().sol.cur['w:W']; get().setSlider(0.95); R.settle(3); const j2 = get().sol.cur['w:W'];
  assert.ok(j1 > 3 * j2, `on A and the slider rod, it controls the current (${(j1 * 1000).toFixed(0)} mA against ${(j2 * 1000).toFixed(0)} mA)`);
  ok.push(`a rheostat on its two ends does nothing for the slider (${(i1 * 1000).toFixed(0)} against ${(i2 * 1000).toFixed(0)} mA); on an end and the slider rod the current goes from ${(j2 * 1000).toFixed(0)} to ${(j1 * 1000).toFixed(0)} mA`);

  /* an ammeter put the wrong way, or on too small a range, gives readings that are flagged and left out of the fit */
  R.fresh(); R.wireUp([['bat.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.-'], ['am.+', 'w.A'], ['w.B', 'bat.-'], ['vm.+', 'w.A'], ['vm.-', 'w.B']]);
  get().setSupply(6); get().setSlider(0.3); get().setKey(true); R.settle(4); get().readMeters();
  const rev = get().rows.at(-1); assert.ok(!rev.ok && /left-hand stop/.test(rev.note), `a reversed ammeter presses its stop and the row says so (“${rev.note}”)`);
  assert.equal(get().analysis.used, 0, 'and a row like that is left out of the fit'); assert.ok(get().analysis.flags.some((f) => /left out/.test(f)), 'which the notebook says');
  R.fresh(); R.wireUp(); get().setSupply(6); get().setSlider(0); get().setKey(true); R.settle(2); get().readMeters(); /* 6 V */
  const hard = get().rows.at(-1); assert.ok(!hard.ok && /right-hand stop/.test(hard.note), `0.7 A on the 0.5 A range pins the needle (“${hard.note}”)`);
  ok.push('a reversed ammeter presses the left-hand stop and a small range the right-hand one: the row says which, and is left out of the fit with the notebook saying so');
}

/* ── 5. The meters, the gauge, the ruler ────────────────────────────────────────────────────────── */
{
  R.fresh(); R.wireUp(); get().setSupply(6); get().setSlider(0.2); get().setKey(true); R.settle(6);
  const reads = (eye) => { get().setEye(eye); return Array.from({ length: 24 }, () => get().readDial('am').div).reduce((a, b) => a + b, 0) / 24; };
  const c = reads('centre'); const l = reads('left'); const r = reads('right');
  near(r - c, 0.5, 0.12, 'an eye to the right reads half a division high'); near(c - l, 0.5, 0.12, 'an eye to the left, half a division low');
  get().setEye('centre');
  /* the screw gauge: ratchet and backlash */
  get().setKey(false); get().setInJaws(true); get().setPlace(0); get().setAngle(0);
  const take = (ratchet, from) => { get().setRatchet(ratchet); if (from === 'above') { get().setOpening(1); get().closeJaws(); } else { get().setOpening(0); get().setOpening(WIRES.constantan.d * 1000 + 0.004); } get().readGauge(); return get().gaugeRows.at(-1); };
  const withRatchet = take(true, 'above'); const without = take(false, 'above');
  assert.ok(without.obs <= withRatchet.obs, 'by the thimble alone the wire is squeezed: never more than with the ratchet');
  assert.ok(/no ratchet/.test(without.note), 'and the row says no ratchet');
  const fromBelow = take(true, 'below');
  assert.ok(Math.abs(fromBelow.obs - withRatchet.obs) >= 0.005 && Math.abs(fromBelow.obs - withRatchet.obs) <= 0.021, `turning the screw up to the wire instead of down onto it differs by the backlash (${(fromBelow.obs - withRatchet.obs).toFixed(3)} mm)`);
  get().setOpening(1.1); get().readGauge(); assert.ok(/not touching/.test(get().gaugeRows.at(-1).note), 'a reading with the jaws loose round the wire says so');
  get().setInJaws(false); get().setOpening(0.5); get().readGauge();
  assert.equal(get().message.key, 'gauge-open', 'a “zero” read with the jaws open and nothing in them is refused'); assert.ok(get().gaugeRows.every((x) => x.kind !== 'zero'), 'and not written down');
  /* the ruler */
  get().setClamp('A'); get().setEye('centre'); const A0 = Array.from({ length: 12 }, () => { get().readLength(); return get().lengthRows.at(-1).mm; }); get().clearLengths();
  near(A0.reduce((a, b) => a + b, 0) / 12, CLAMP_MM.A, 0.25, 'the ruler is read to the clamp, to within a quarter of a millimetre on average');
  get().setEye('left'); const AL = Array.from({ length: 12 }, () => { get().readLength(); return get().lengthRows.at(-1).mm; }); get().clearLengths();
  near(AL.reduce((a, b) => a + b, 0) / 12 - A0.reduce((a, b) => a + b, 0) / 12, -0.5, 0.35, 'and an eye to the left moves it by half a millimetre');
  ok.push('the eye matters everywhere: an eye to the side moves a needle by half a division and the ruler by half a millimetre; on the gauge the ratchet and the direction of the last turn (backlash) change the reading, a loose jaw is flagged, and a “zero” with nothing between open jaws is refused');
}

/* ── 6. The rest of the bench ─────────────────────────────────────────────────────────────────── */
{
  R.fresh(); R.wireUp(); get().setKey(true); get().setWire('nichrome');
  assert.equal(get().message.key, 'key-first', 'the wire is not changed with the plug in'); assert.equal(get().p.w.which, 'constantan');
  get().setKey(false); get().setWire('nichrome'); assert.equal(get().p.w.which, 'nichrome', 'with the plug out it is');
  get().reveal(); assert.equal(get().revealed, false, 'the true values are not given before there are readings'); assert.equal(get().message.key, 'nothing-yet');
  get().setKey(true); get().setSlider(0.3); get().setSupply(6); R.settle(3); get().readMeters(); get().reveal(); assert.equal(get().revealed, true, 'asked for after readings');
  /* zeros taken with the current on */
  R.fresh(); R.wireUp(); get().setSupply(6); get().setSlider(0.3); get().setKey(true); R.settle(4); get().readZeros();
  assert.ok(get().zeroRows.length === 2 && get().zeroRows.every((z) => z.current), 'a zero read with current flowing is written down as it is');
  assert.ok(get().analysis.flags.some((f) => /with current flowing/.test(f)), 'and the notebook says it is not a zero error');
  /* notebook survives a fresh bench; the same seed gives the same instruments and the same numbers */
  R.careful(); const rho1 = get().analysis.rho; const zeroA = get().p.am.zero; get().reset();
  assert.equal(get().rows.length, 6, 'a fresh bench keeps the notebook'); assert.equal(get().leads.length, 0, 'and loses the leads'); near(get().p.am.zero, zeroA, 1e-12, 'with the same meters (same zero error)');
  near(get().analysis.rho, rho1, 1e-18, 'and the same ρ from it');
  const a = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.ia, r.vd])); })(); const b = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.ia, r.vd])); })();
  assert.equal(a, b, 'the same actions give the same readings');
  ok.push('the wire is changed only with the plug out; the true values are asked for only after readings; a zero read with current flowing is flagged; a fresh bench keeps the notebook and the same meters; the same actions give the same notebook');
}

console.log('XII-PHY-A01 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
