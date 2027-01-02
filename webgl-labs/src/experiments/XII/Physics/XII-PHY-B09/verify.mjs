/**
 * verify.mjs — XII-PHY-B09, the I–V characteristics of a p–n junction diode.
 *
 * The circuit is the kit's (shared/circuit/verify.mjs holds the solver, the parts and the needle to closed forms); here the diode is held to its own law and to the numbers a datasheet gives,
 * the forward circuit to a Thevenin equivalent worked out by hand, the meters' effect on what they measure to the formulas for it, a student robot — wiring both circuits, noting the rests, going up
 * through the currents, turning the diode round and going down through the voltages — to the knee and the ideality factor that perfect instruments would give, and then each mistake is made on purpose
 * (no protective resistor, an LED taken past its breakdown, the wrong range, a meter the wrong way round or not wired, the voltmeter where it should not be, too few points) and must change the
 * numbers or the notebook as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { DEFS, DIODES, VT, diodeV, reverseI, kneeOf, etaOf, modelKnee, modelEta, meterR, loading } from './engine/diode.js';
import { decR } from '../../../../shared/circuit/parts.js';
import { junctionV } from './engine/useDiode.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const f = (x, d = 2) => x.toFixed(d);
const fresh = () => { get().reset(); get().clearRows(); get().setSpeed(1); };
const part = (id) => DEFS.find((d) => d.id === id);
const Id = () => (get().sol.cur['d:D'] ?? 0) + (get().sol.cur['d:leak'] ?? 0);        // the current through the diode, junction and leakage, anode to cathode
const flagged = (re) => get().analysis.flags.some((x) => re.test(x));
const FWD_NO_V = R.FWD_A.filter(([a]) => !a.startsWith('vf.'));

/* ── 1. The diode: its own law, and the numbers on a datasheet ────────────────────────────────── */
{
  const want = { si: [[1e-3, 0.597, 0.02], [10e-3, 0.716, 0.02]], ge: [[1e-3, 0.221, 0.03], [10e-3, 0.346, 0.03]], led: [[1e-3, 1.739, 0.05], [10e-3, 1.923, 0.06]] };
  const revWant = { si: [0.5e-6, 1.6e-6], ge: [5e-6, 9e-6], led: [0, 1e-8] };
  for (const [k, o] of DIODES.entries()) {
    for (const [I, V, tol] of want[o.id]) near(diodeV(o, I), V, tol, `${o.label}: ${I * 1e3} mA needs about ${V} V`);
    const Vr = o.id === 'led' ? 3 : 10; const r = reverseI(o, Vr); assert.ok(r >= revWant[o.id][0] && r <= revWant[o.id][1], `${o.label}: reverse current at ${Vr} V is ${r * 1e6} µA`);
    /* the solved circuit obeys the same law, at every point of the divider */
    fresh(); get().setVolts(1); get().setDiode(k); R.rewire(FWD_NO_V); get().setK1(true);
    for (const x of [0.1, 0.2, 0.35, 0.6, 1]) {
      get().setSlider(x); const I = get().sol.cur['d:D']; const V = get().sol.node['d.1'] - get().sol.node['d.2'];
      if (I > 2e-5) near(V, diodeV(o, I, 25), 0.0002, `${o.label} at slider ${x}: the voltage across it is the junction's plus I × the bulk resistance`);
    }
  }
  /* what a degree does: the saturation current doubles in about ten kelvin, the voltage at a fixed current falls about 2 mV a kelvin (an LED, with its wide gap, a little over a third of that) */
  const dv = (o) => (diodeV(o, 10e-3, 35) - diodeV(o, 10e-3, 25)) / 10;
  assert.ok(dv(DIODES[0]) < -1.2e-3 && dv(DIODES[0]) > -2.3e-3 && dv(DIODES[1]) < -1.2e-3 && dv(DIODES[1]) > -2.3e-3, `silicon and germanium lose about 1.5 mV a kelvin at 10 mA (${f(dv(DIODES[0]) * 1e3, 2)} and ${f(dv(DIODES[1]) * 1e3, 2)})`);
  assert.ok(dv(DIODES[2]) < -0.2e-3 && dv(DIODES[2]) > -1e-3, `an LED loses less (${f(dv(DIODES[2]) * 1e3, 2)} mV/K)`);
  const kn = DIODES.map((o) => modelKnee(o, [10e-3, 14e-3, 18e-3, 22e-3, 26e-3, 30e-3]).V);
  near(kn[0], 0.69, 0.03, 'silicon knee, by the textbook construction'); near(kn[1], 0.285, 0.03, 'germanium knee'); near(kn[2], 1.82, 0.05, 'red LED knee');
  const et = DIODES.map((o) => modelEta(o, [1e-4, 2e-4, 4e-4, 8e-4, 1.5e-3, 2.5e-3]).n);
  near(et[0], 2.0, 0.05, 'silicon: the bend gives its ideality factor'); assert.ok(et[1] > 1.5 && et[1] < 1.75, 'germanium: a little over its 1.5, the bulk resistance adds I R'); assert.ok(et[2] > 1.9 && et[2] < 2.3, 'LED');
  ok.push(`the diodes: 1 mA / 10 mA at 0.60 / 0.72 V (silicon), 0.22 / 0.35 V (germanium), 1.74 / 1.92 V (LED); the solved circuit obeys the junction law to 0.2 mV; ${f(dv(DIODES[0]) * 1e3, 1)} mV/K; knees ${kn.map((x) => f(x, 2)).join(' / ')} V; η ${et.map((x) => f(x, 2)).join(' / ')}`);
}

/* ── 2. The forward circuit by hand ────────────────────────────────────────────────────────────── */
{
  /* the slider at B: the winding (50 Ω) lies across the supply and the load across the winding — a Thevenin source, solved with the diode equation by iteration */
  fresh(); get().setVolts(1); R.rewire(FWD_NO_V); get().setSlider(1); get().setK1(true);
  const o = DIODES[0]; const lead = 0.01; const E = 6;
  const Rs = 0.6 + lead + 0.02 + lead + lead;                                // internal, bat.+ → k1.1, plug, k1.2 → rh.A, rh.B → bat.−
  const Vth = (E * 50) / (50 + Rs); const Rth = (Rs * 50) / (50 + Rs);
  const RL = lead + decR(part('pr'), [0, 2, 0, 0]) + lead + 3.3 + lead + lead + 0.05;     // rh.A → pr.A, the box, pr.B → ma.+, the milliammeter, ma.− → d.1, d.2 → rh.C, the slider's contact
  let I = 1e-3; for (let i = 0; i < 200; i += 1) { const V = diodeV(o, I, 25); I = (Vth - V) / (RL + Rth); }
  rel(get().sol.cur['ma:R'], I, 0.004, 'the current in the milliammeter, from the Thevenin equivalent and the diode equation');
  rel(get().sol.src * (50 + Rs) / 50 > 0 ? get().sol.cur['d:D'] : 0, I, 0.004, 'and in the diode');
  near(get().sol.node['d.1'] - get().sol.node['d.2'], diodeV(o, I, 25), 0.001, 'and the voltage across it');
  ok.push(`the forward circuit at the top of the divider, by Thevenin: ${f(I * 1e3, 3)} mA by hand, ${f(get().sol.cur['ma:R'] * 1e3, 3)} mA solved`);
}

/* ── 3. The meters are in the circuit ──────────────────────────────────────────────────────────── */
{
  /* forward, voltmeter across the diode alone: the ammeter counts the voltmeter's current too */
  fresh(); get().setVolts(1); R.rewire(R.FWD_A); get().setMaRange(1); get().setK1(true); R.aimI(0.4e-3); R.settle(3);
  let Vd = get().sol.node['d.1'] - get().sol.node['d.2']; const Ivm = Math.abs(get().sol.cur['vf:R']);
  near(Ivm, Vd / meterR('vf', 0), 1e-9, 'the voltmeter draws V ÷ 10 kΩ on its 1 V range');
  near(get().sol.cur['ma:R'] - Id(), Ivm, 1e-9, 'the milliammeter counts the diode’s current and the voltmeter’s');
  const ratio = get().sol.cur['ma:R'] / Id(); assert.ok(ratio > 1.1, `at 0.4 mA the milliammeter reads ${f((ratio - 1) * 100, 0)} % too much`);
  /* the voltmeter across the diode and the ammeter: the ammeter is exact, the voltmeter reads the drop across it as well */
  R.moveVoltmeter('vf', 'ma.+', 'd.2'); R.settle(3);
  near(get().sol.cur['ma:R'], Id(), 1e-9, 'with the voltmeter across both, the milliammeter carries only the diode’s current');
  const Vb = Math.abs(get().sol.cur['vf:R']) * meterR('vf', 0); Vd = get().sol.node['d.1'] - get().sol.node['d.2'];
  near(Vb - Vd, get().sol.cur['ma:R'] * 33, 1e-5, 'and the voltmeter reads the diode’s voltage plus I × 33 Ω (and the few microvolts of the lead between them)');
  /* reverse: the 15 V voltmeter across the diode alone pushes more through the microammeter than the diode leaks */
  fresh(); get().setVolts(3); get().setAm('ua'); get().setVm('vr'); get().setPart('d', { ...get().p.d, flip: true }); R.rewire(R.REV_A); get().setSlider(0.85); get().setK1(true); R.settle(4);
  const dA = get().readDial('ua'); assert.equal(dA.stop, 'high', 'across the diode alone the microammeter is pushed off scale by the voltmeter’s own 60 µA');
  R.moveVoltmeter('vr', 'ua.+', 'd.2'); R.settle(5); R.look(); const dB = get().readDial('ua'); assert.ok(!dB.stop && dB.value > 0.4e-6 && dB.value < 2e-6, `across both, it reads the diode’s own ${f(dB.value * 1e6, 2)} µA`);
  rel(get().sol.cur['ua:R'], Math.abs(Id()), 1e-3, 'and that is the current through the diode (to the picoamperes that every node leaks)');
  ok.push(`the meters load the circuit: across the diode alone the voltmeter’s ${f(Ivm * 1e6, 0)} µA is in the milliammeter’s reading (${f((ratio - 1) * 100, 0)} % at 0.4 mA); across both the voltmeter reads I × R of the ammeter too; in reverse the 15 V voltmeter across the diode alone drives the microammeter off scale`);
}

/* ── 4. A careful student, each diode ──────────────────────────────────────────────────────────── */
const runs = {};
{
  const bad = /Only|Fewer|stop at|left out|another diode|warming|None of|reach only/;
  for (const [k, o] of DIODES.entries()) {
    const a = R.careful({ diode: k }); runs[o.id] = a; const t = get().truth();
    assert.ok(a.fwd.length >= 12 && a.rev.length >= 5, `${o.label}: both runs are in the notebook`);
    assert.ok(!a.flags.some((x) => bad.test(x)), `${o.label}: a careful run is not told it was careless (${a.flags.join(' | ')})`);
    near(a.knee.V, t.kneeModel.V, 0.03, `${o.label}: the knee from the student's points is the one that perfect instruments would give`);
    rel(a.eta.n, t.etaModel.n, 0.12, `${o.label}: and so is the ideality factor from the bend`);
    near(a.op.rdc * a.op.I, a.op.V, 1e-9, 'R is V ÷ I'); assert.ok(a.op.rac > 0 && a.op.rac < a.op.rdc, `${o.label}: the dynamic resistance (${f(a.op.rac, 1)} Ω) is smaller than the static one (${f(a.op.rdc, 1)} Ω)`);
    rel(a.op.rac, (o.n * VT) / a.op.I + o.rs, 0.25, `${o.label}: and it is the junction’s n V_T / I plus the crystal’s own ${o.rs} Ω`);
    assert.ok(a.op.th && a.op.rac > a.op.th - 0.6, `${o.label}: so no less than n V_T / I from the student’s own n (${f(a.op.th, 1)} Ω)`);
    assert.ok(Math.abs(get().p.d.T - 25) < 40, 'the junction is warm, not melted');
  }
  const si = runs.si; const ge = runs.ge; const led = runs.led;
  near(si.knee.V, 0.69, 0.04, 'silicon knee near 0.7 V'); near(ge.knee.V, 0.29, 0.04, 'germanium knee near 0.3 V'); near(led.knee.V, 1.82, 0.08, 'red LED knee near 1.8 V');
  assert.ok(si.knee.V > ge.knee.V + 0.3 && led.knee.V > si.knee.V + 1, 'germanium < silicon < LED');
  assert.ok(ge.revAt.I > 3 * si.revAt.I, `germanium leaks several times what silicon does in reverse (${f(ge.revAt.I * 1e6, 1)} against ${f(si.revAt.I * 1e6, 1)} µA at 10 V)`);
  assert.ok(si.revAt.I > 0.4e-6 && si.revAt.I < 2e-6, 'and silicon’s is about a microampere');
  ok.push(`a careful student on each diode: knee ${f(si.knee.V, 3)} / ${f(ge.knee.V, 3)} / ${f(led.knee.V, 3)} V (silicon / germanium / LED), η ${f(si.eta.n, 2)} / ${f(ge.eta.n, 2)} / ${f(led.eta.n, 2)}, both within the model's own extrapolation (0.03 V, 12 %); reverse ${f(si.revAt.I * 1e6, 1)} / ${f(ge.revAt.I * 1e6, 1)} µA at 10 V`);
}

/* ── 5. Where the voltmeter goes ───────────────────────────────────────────────────────────────── */
{
  const cur = [0.1e-3, 0.2e-3, 0.4e-3, 0.8e-3, 1.5e-3, 2.5e-3, 4e-3, 7e-3, 10e-3, 14e-3, 18e-3, 22e-3, 26e-3, 29e-3];
  const run = (pos) => { fresh(); get().setVolts(1); R.setBox(200); R.rewire(R.FWD_A); R.rest(); R.forward({ currents: cur, pos }); const a = get().analysis; return { a, t: get().truth() }; };
  const A = run('a'); const B = run('b'); const M = run('mixed');
  rel(A.a.eta.n, A.t.etaModel.n, 0.5, 'sanity');
  assert.ok(Math.abs(A.a.eta.n / A.t.etaModel.n - 1) > 0.15, `across the diode alone all the way down the ammeter is wrong where the diode passes least: η ${f(A.a.eta.n, 2)} against ${f(A.t.etaModel.n, 2)}`);
  assert.ok(A.a.flags.some((x) => /across the diode alone, took more than 5 %/.test(x)), 'and the notebook says so');
  assert.ok(B.a.flags.some((x) => /across the diode and the ammeter together, counted more than 5 %/.test(x)), 'across both all the way up the voltmeter counts the drop in the ammeter, and the notebook says so');
  near(B.a.knee.V, M.a.knee.V, 0.015, 'across both, the knee hardly moves: a resistance in series does not shift where the steep line meets the axis');
  const dr = B.a.op.rac - M.a.op.rac; assert.ok(dr > 2 && dr < 5, `but the dynamic resistance is too large by the milliammeter’s own 3.3 Ω (${f(B.a.op.rac, 1)} against ${f(M.a.op.rac, 1)} Ω)`);
  assert.ok(B.a.op.rdc - M.a.op.rdc > 2, 'and so is V ÷ I');
  rel(M.a.eta.n, M.t.etaModel.n, 0.08, 'switching the voltmeter from across-both (below 0.3 mA) to across-the-diode (above) gets η');
  near(M.a.knee.V, M.t.kneeModel.V, 0.02, 'and the knee');
  ok.push(`where the voltmeter goes: across the diode alone throughout η ${f(A.a.eta.n, 2)} (true ${f(A.t.etaModel.n, 2)}), across both throughout r ${f(B.a.op.rac, 1)} Ω against ${f(M.a.op.rac, 1)} Ω (the milliammeter’s 3.3 Ω), switched at 0.3 mA η ${f(M.a.eta.n, 2)} and knee ${f(M.a.knee.V, 3)} V; each is flagged`);
}

/* ── 6. The mistakes ───────────────────────────────────────────────────────────────────────────── */
{
  /* no protective resistor: the milliammeter takes the current and burns */
  fresh(); get().setVolts(1); R.setBox(0); R.rewire(R.FWD_A); R.rest(); const zma = get().p.ma.zero; get().setSlider(0.5); get().setK1(true); R.settle(3);
  assert.ok(get().incidents.some((i) => i.key === 'bent-ma') && get().p.ma.zero > zma + 0.1 && !get().p.ma.burnt, 'the box at zero, the divider half way: 0.14 A slams the milliammeter against its stop and bends the needle (the rheostat’s own resistance saves the coil)');
  get().setSlider(1); R.settle(3);
  assert.equal(get().p.ma.burnt, true, 'with the divider at its top: over an ampere through a milliammeter burns it'); assert.equal(get().power, 'tripped'); assert.ok(get().incidents.some((i) => i.trip && /burnt/.test(i.text)));
  get().readPoint(); const r0 = get().rows.at(-1); assert.ok(!r0.ok && /burnt/.test(r0.note), 'a reading of a burnt meter is flagged and not used');
  get().setK1(false); get().replace(); assert.equal(get().p.ma.burnt, false, 'a new meter'); assert.equal(get().power, 'dead');
  /* an LED with no meter in the way and only 10 Ω: the LED fails */
  fresh(); get().setVolts(1); get().setDiode(2); R.setBox(10); R.rewire([...R.FWD_A.filter(([a, b]) => !/^(ma|vf)\./.test(a) && !/^(ma|vf)\./.test(b)), ['pr.B', 'd.1']]); get().setSlider(1); get().setK1(true); R.settle(3);
  assert.equal(get().p.d.burnt, true, 'an LED at 0.35 A with only 10 Ω to limit it fails'); assert.ok(get().incidents.some((i) => /LED has failed/.test(i.text)), 'and says so'); near(Id(), 0, 1e-6, 'a failed diode passes nothing');
  get().setK1(false); get().setDiode(2); assert.equal(get().p.d.burnt, false, 'a new one from the box, with the key out');
  /* an LED in reverse past its breakdown takes the microammeter with it */
  fresh(); get().setDiode(2); get().setVolts(3); get().setPart('d', { ...get().p.d, flip: true }); get().setAm('ua'); get().setVm('vr'); R.rewire(R.REV_B); get().setSlider(0.9); get().setK1(true); R.settle(3);
  assert.equal(get().p.ua.burnt, true, 'beyond about 6 V the LED breaks down and the microammeter takes milliamperes'); assert.equal(get().power, 'tripped');
  /* the 1 V range at 2 V: the needle is slammed and bent */
  fresh(); get().setDiode(2); get().setVolts(1); R.rewire(R.FWD_A); const z0 = get().p.vf.zero; get().setMaRange(0); get().setK1(true); R.aimI(15e-3); R.settle(3);
  assert.ok(get().incidents.some((i) => /bent/.test(i.key)) && get().p.vf.zero > z0 + 0.1, 'about 1.9 V on the 0–1 V range slams the needle and shifts its zero');
  /* the voltmeter the wrong way round */
  fresh(); get().setVolts(1); R.rewire([...R.FWD_A.filter(([a]) => a !== 'vf.+' && a !== 'vf.-'), ['vf.-', 'd.1'], ['vf.+', 'd.2']]); get().setK1(true); R.aimI(5e-3); R.look(); get().readPoint();
  const wr = get().rows.at(-1); assert.ok(!wr.ok && /zero stop/.test(wr.note), 'a voltmeter connected backwards presses against its zero stop and the pair is not used'); get().setK1(false);
  /* the voltmeter across the diode alone in reverse: the microammeter is off scale */
  fresh(); get().setDiode(0); get().setVolts(3); get().setPart('d', { ...get().p.d, flip: true }); get().setAm('ua'); get().setVm('vr'); R.rewire(R.REV_A); get().setSlider(0.85); get().setK1(true); R.look(); get().readPoint();
  const ro = get().rows.at(-1); assert.ok(!ro.ok && /off scale/.test(ro.note), 'in reverse with the voltmeter across the diode alone, the microammeter is off scale and the reading is not used');
  /* the plug out; a meter that is not wired */
  fresh(); R.rewire(R.FWD_A); get().readPoint(); assert.ok(!get().rows.at(-1).ok && /key out/.test(get().rows.at(-1).note), 'a pair read with the plug out is not a reading');
  get().setAm('ua'); get().setK1(true); R.aimI(2e-3); R.look(); get().readPoint(); assert.ok(!get().rows.at(-1).ok && /not wired/.test(get().rows.at(-1).note), 'the microammeter is not in the circuit, and the notebook says so'); get().setK1(false);
  /* a voltmeter across the diode and the protective resistor */
  fresh(); R.rewire([...R.FWD_A.filter(([a]) => a !== 'vf.+'), ['vf.+', 'pr.A']]); get().setAm('ma'); get().setK1(true); R.aimI(5e-3); R.look(); get().readPoint();
  assert.ok(!get().rows.at(-1).ok && /more than the diode/.test(get().rows.at(-1).note), 'a voltmeter across more than the diode is not a diode voltage'); get().setK1(false);
  ok.push('each mistake lands where it should: no protective resistor burns the milliammeter and trips the bench (a new meter, the same circuit); an LED with 10 Ω and the divider at its top fails and is replaced from the box; an LED in reverse past 6 V takes the microammeter; 1 V range at 2 V bends the needle; a voltmeter backwards, a voltmeter across the diode alone in reverse, the plug out, an unwired meter, a voltmeter across more than the diode — none is a reading');
}

/* ── 7. The notebook, and what it will not use ─────────────────────────────────────────────────── */
{
  /* few points, and not up the steep part */
  fresh(); get().setVolts(1); R.rewire(R.FWD_A); R.rest(); R.forward({ currents: [0.4e-3, 1.5e-3, 4e-3] });
  const a = get().analysis; assert.ok(flagged(/Only 3 forward readings/) && flagged(/stop at/) && flagged(/Fewer than four/), 'three readings, none above 4 mA: too few, too low, and the bend is not drawn');
  assert.equal(a.knee, null, 'and no knee is offered'); assert.ok(a.eta === null || a.eta.pts <= 3, 'η needs three in the bend');
  /* readings for another diode are kept apart */
  get().setK1(false); get().setDiode(1); assert.equal(get().analysis.fwd.length, 0, 'the germanium diode has no readings of its own yet'); assert.ok(flagged(/belong to another diode/), 'the others are counted and left out');
  get().setDiode(0); assert.equal(get().analysis.fwd.length, 3, 'and they come back with their diode');
  /* the rests: not noted, noted, noted with current */
  fresh(); get().setVolts(1); R.rewire(R.FWD_A); R.forward({ currents: [0.1e-3, 0.2e-3, 0.4e-3, 0.8e-3, 1.5e-3, 2.5e-3, 4e-3, 7e-3, 10e-3, 15e-3, 20e-3, 28e-3] });
  assert.ok(flagged(/note where its needle rests/), 'with no rests noted the smallest readings carry a warning'); const noRest = get().analysis.knee.V;
  get().setK1(false); R.settle(3); get().readZeros(); const z = get().zeroRows.slice(-4); assert.ok(z.every((r) => !r.current), 'the rests were read with the plug out'); assert.ok(!flagged(/note where its needle rests/), 'noted: the warning goes');
  const t = get().truth(); for (const row of z) near(row.div, t.meters[row.meter].zero, 0.35, `the rest of the ${row.meter} as noted is its zero error`);
  get().setK1(true); get().readZeros(); assert.ok(flagged(/with current flowing/), 'a “rest” noted with current flowing is flagged and ignored');
  /* the true values only when asked */
  assert.equal(get().analysis.model, null, 'nothing of the diode before it is asked for'); get().reveal(); assert.equal(get().revealed, true); assert.ok(get().analysis.model && get().analysis.model.fwd.length > 20, 'the diode itself is drawn once asked');
  assert.equal(get().truth().diode.id, 'si'); get().clearRows(); assert.equal(get().revealed, false, 'a cleared notebook keeps nothing of the truth'); get().reveal(); assert.equal(get().revealed, false, 'asking with no reading shows nothing');
  /* warming: a germanium diode read straight after a step is still warming; a minute later it is not */
  fresh(); get().setVolts(1); get().setDiode(1); R.setBox(100); R.rewire(R.FWD_A); get().setK1(true); get().setMaRange(0); R.aimI(28e-3); R.settle(2); get().tapMeter('ma'); get().tapMeter('vf'); R.settle(0.5); get().readPoint();
  assert.ok(get().p.d.T - 25 < 3 && /warming/.test(get().rows.at(-1).note) && flagged(/still warming up/), 'read two seconds after the step, a germanium diode at 28 mA is still warming and the row says so');
  R.settle(90); get().readPoint(); assert.ok(!/warming/.test(get().rows.at(-1).note), `a minute and a half later it has settled at ${f(get().p.d.T, 1)} °C`); assert.ok(get().p.d.T > 28, 'it is several kelvin above the room');
  get().setK1(false);
  const same = () => { R.careful({ diode: 0 }); return JSON.stringify(get().rows.map((r) => [r.V, r.I, r.dir, r.vposLabel])); };
  assert.equal(same(), same(), 'the same actions give the same notebook');
  ok.push('three readings are too few, too low and without a bend, and no knee is offered; readings for another diode are kept apart and come back; with no rest noted the small readings are warned, noted rests match the needles’ own zero errors and a rest taken with current is ignored; the diode itself appears only when asked; a germanium diode read two seconds after a step is flagged as warming and a minute later it is not; the same actions give the same notebook');
}

/* ── 8. The shelf, and what can be changed with the plug in ────────────────────────────────────── */
{
  fresh(); assert.equal(get().dk, 0); near(decR(part('pr'), get().p.pr.digits) - 200, 0, 1, 'the protective box comes set to 200 Ω (to the coils’ own tolerance)'); assert.equal(get().p.rh.x, 0, 'and the divider to zero');
  get().setVolts(7); assert.equal(get().p.bat.k, 0, 'a supply setting that is not on the switch is not taken'); get().setSlider(2); assert.equal(get().p.rh.x, 1, 'the slider stays on its rod'); get().setSlider(0);
  get().setDial('pr', 0, 12); assert.equal(get().p.pr.digits[0], 9, 'a dial stops at 9'); get().stepDial('pr', 0, 1); assert.equal(get().p.pr.digits[0], 0, 'and comes round to 0'); get().setDial('pr', 0, 0);
  R.rewire(R.FWD_A); get().setK1(true); get().setDiode(1); assert.equal(get().dk, 0, 'the diode changes only with the plug out'); assert.ok(/plug out/i.test(get().message?.title ?? ''), 'and says so');
  const fl = get().p.d.flip; get().flipDiode(); assert.equal(get().p.d.flip, fl, 'nor is it turned round with the plug in');
  get().setVolts(1); R.aimI(5e-3); assert.ok(Id() > 4e-3 && junctionV(get()) > 0.5, 'forward as wired');
  get().setK1(false); get().flipDiode(); get().setK1(true); assert.ok(junctionV(get()) < 0 && Id() < 0 && Math.abs(Id()) < 2e-6, 'turned round in its clips, the same leads make it a reverse diode, passing a microampere');
  get().setK1(false); get().setDiode(2); assert.equal(get().dk, 2); assert.equal(get().p.d.flip, false, 'a diode from the box comes the right way round'); assert.equal(get().analysis.used, 0);
  get().setVm('x'); assert.equal(get().vm, 'vf', 'there are two voltmeters'); get().setAm('ua'); assert.equal(get().am, 'ua'); get().setBias('reverse'); assert.equal(get().bias, 'reverse'); get().setBias('sideways'); assert.equal(get().bias, 'reverse');
  get().reset(); assert.equal(get().dk, 0); assert.equal(get().bias, 'forward'); assert.equal(get().am, 'ma'); assert.equal(get().p.d.flip, false, 'a fresh bench is the first diode, forward, the milliammeter');
  ok.push('the shelf: the box starts at 200 Ω and the divider at zero; a supply that is not on the switch, a dial past 9, a slider past its rod are all kept in range; the diode is changed or turned round only with the plug out, and turned round the same leads make it a reverse diode; a fresh bench puts it all back');
}

console.log('XII-PHY-B09 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
