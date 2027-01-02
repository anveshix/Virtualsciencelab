/**
 * verify.mjs — XII-PHY-ACT-A5, the variation of potential drop with the length of a wire.
 *
 * The circuit's physics is the kit's (shared/circuit/verify.mjs). Here the wire on its board is held to what the sheet says — a drop proportional to the length tapped off, a gradient of
 * Iρ/A that depends on the current, the material and the thickness — through the readings a careful student takes from the needle and the scale; and then every slip the sheet warns
 * about is made on purpose: a jockey dragged, a plug left in, a voltmeter the wrong way round or in the wrong place, the wrong range, readings bunched together.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { WIRES, PW, perMetre, voltmeterEnds, tapped, analyse, EMPTY_ANALYSIS } from './engine/potential.js';
import { wireR } from '../../../../shared/circuit/parts.js';
import { linearFit } from '../../../../shared/numerics.js';
import { machine } from './engine/usePotential.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => near(got / want, 1, tol, label);
const last = () => get().rows.at(-1);
const trueV = () => Math.abs(get().sol.node['pw.A'] - get().sol.node['pw.J']);
const wireI = () => Math.abs(get().sol.cur['pw:wA']);
const press = (cm, hold = 3) => { get().pressJockey(false); get().setJockey(cm); get().pressJockey(true); R.settle(hold); };
const fresh = (o = {}, u = {}) => { R.fresh(); R.wireUp(o); R.setUp(u); };

/* ── 1. The drop is proportional to the length tapped off ───────────────────────────────────── */
{
  fresh({}, { slider: 0.15, zero: false });
  const pts = []; let I = 0;
  for (const cm of [5, 15, 25, 35, 45, 55, 65, 75, 85, 95]) { press(cm); pts.push([cm / 100, trueV()]); I = wireI(); }
  const f = linearFit(pts); const T = get().p.pw.T; const Rw = wireR({ ...WIRES.c23, L: PW.L }, T);
  assert.ok(f.r2 > 0.99995, `V against l is a straight line (r² = ${f.r2})`);
  rel(f.slope, (I * Rw) / PW.L, 0.015, 'the slope is I·R/L, the current times the wire’s resistance per metre');
  near(f.intercept, I * PW.endA, 0.003, 'and the line cuts the axis at I × the resistance of the end clamp, not at the origin');
  near(I, 3 / (Rw + 0.6 + 0.3 + 4.5 + 0.2), 0.02, `the current is what the battery, the rheostat and the wire make it (${I.toFixed(3)} A)`);
  ok.push(`the drop between the end terminal and the jockey is a straight line in l (r² ${f.r2.toFixed(6)}) with slope I·R/L = ${f.slope.toFixed(3)} V/m, cutting the V axis at ${(f.intercept * 1000).toFixed(1)} mV = I × the end clamp's ${PW.endA} Ω`);
}

/* ── 2. The notebook a careful student writes ───────────────────────────────────────────────── */
{
  fresh({}, { slider: 0.15 });
  const a = R.run();
  const m = a.main; const kTrue = get().rows.reduce((t, r) => t + r.truth.k, 0) / get().rows.length;
  assert.equal(a.used, 7, 'all seven readings are good'); assert.equal(m.which, 'c23');
  rel(m.k, kTrue, 0.025, 'the slope of the student’s own line is the bench’s gradient');
  assert.ok(m.r2 > 0.9995, `r² ${m.r2}`);
  near(m.c, get().rows[0].truth.I * PW.endA, 0.012, 'the intercept is what the end clamp leaves');
  assert.ok(m.nI === 7 && m.dI < 0.01, 'the ammeter shows the current steady through the run');
  rel(m.kPerI, perMetre(WIRES.c23), 0.03, 'k / I is ρ/A of the tables for the 0.61 mm constantan');
  assert.deepEqual(a.flags.length, 1, `the only thing the notebook has to say is the intercept: ${a.flags}`); assert.match(a.flags[0], /cuts the V axis/);
  assert.ok(get().rows.every((r) => r.ok && r.end === 'A' && r.l > 9 && r.l < 100.2), 'every row is a reading of the length from the A end');
  ok.push(`seven readings from the needle and the scale: k = ${m.k.toFixed(3)} ± ${m.dk.toFixed(3)} V/m against the bench's ${kTrue.toFixed(3)} (${(((m.k - kTrue) / kTrue) * 100).toFixed(1)} %), r² ${m.r2.toFixed(5)}, an intercept of ${(m.c * 1000).toFixed(0)} mV that the notebook asks to be explained; k/I = ${m.kPerI.toFixed(3)} Ω/m = ρ/A (${perMetre(WIRES.c23).toFixed(3)})`);
}

/* ── 3. The gradient is Iρ/A: the material, the thickness ──────────────────────────────────── */
{
  const per = {};
  for (const w of ['c23', 'c20', 'n23']) {
    fresh({}, { slider: 0.2 }); get().setWire(w); R.settle(3); get().setSlider(0.2);
    const a = R.run(); per[w] = a.main;
    assert.equal(a.main.which, w); rel(a.main.kPerI, perMetre(WIRES[w]), 0.035, `${w}: k/I = ρ/A`);
  }
  rel(per.c23.kPerI / per.c20.kPerI, (0.91 / 0.61) ** 2, 0.04, 'a wire 1.5 times as thick has 1/2.2 of the gradient for the same current');
  rel(per.n23.kPerI / per.c23.kPerI, 1.1 / 0.49, 0.04, 'nichrome of the same thickness has 2.2 times the gradient of constantan');
  ok.push(`k/I = ρ/A for each wire as the tables and the spool give it (constantan 0.61: ${per.c23.kPerI.toFixed(2)}, 0.91: ${per.c20.kPerI.toFixed(2)}, nichrome 0.61: ${per.n23.kPerI.toFixed(2)} Ω/m); thickness and material change the gradient by the ratios of A and ρ`);
}

/* ── 4. Which end, which way round, which posts ────────────────────────────────────────────── */
{
  fresh({ end: 'B' }, { slider: 0.15 });
  assert.deepEqual(voltmeterEnds(get().leads), { end: 'B', plus: 'end' });
  // the voltmeter's red lead is on end B, and B is the low-potential end: the needle is pressed against its stop until the leads are changed
  R.readAt(40, { keyOut: false }); const r = last();
  assert.equal(r.end, 'B'); assert.ok(!r.ok && /left-hand stop/.test(r.note), `the red lead on the low-potential end: ${r.note}`);
  fresh({ end: 'B', rev: true }, { slider: 0.15 });
  const a = R.run();
  assert.ok(a.used === 7 && a.main.n === 7, 'with the leads changed over, the readings are good');
  assert.ok(get().rows.every((r) => r.end === 'B' && Math.abs(r.l - (100 - r.pos)) < 0.01), 'and l is measured from the end the voltmeter is on: 100 − the scale reading');
  rel(a.main.k, get().rows[0].truth.k, 0.03, 'the gradient from the B end is the same one');
  fresh({}, { slider: 0.15 }); get().disconnect(R.leadId('vm.-', 'pw.J')); get().connect('vm.-', 'pw.B'); R.readAt(40, { keyOut: false });
  assert.equal(voltmeterEnds(get().leads), null, 'a voltmeter across the whole wire is not across a length of it'); assert.ok(!last().ok && /not between an end terminal/.test(last().note));
  fresh({}, { slider: 0.15 }); get().disconnect(R.leadId('vm.-', 'pw.J')); get().connect('vm.-', 'rh.C'); R.readAt(40, { keyOut: false });
  assert.ok(!last().ok && /not between/.test(last().note), 'nor is one across the rheostat');
  ok.push('l is measured from whichever end terminal the voltmeter is on (100 − the scale reading from B); the red lead on the low end presses the needle on its stop and the row is refused; a voltmeter across the whole wire or the rheostat is not across a length tapped off');
}

/* ── 5. Press, do not drag ────────────────────────────────────────────────────────────────── */
{
  fresh({}, { slider: 0.15, zero: false });
  press(20); const before = []; for (const cm of [30, 50, 70, 90]) { press(cm); before.push(trueV()); }
  assert.equal(get().p.pw.scars.length, 0, 'lifting, moving and pressing leaves the wire as it was');
  get().pressJockey(true); get().setJockey(25); get().setJockey(30); get().setJockey(80); R.settle(3);
  const sc = get().p.pw.scars; assert.ok(sc.length >= 1 && sc.every((c) => c.w === 'c23'), `dragged while pressed, it scores the wire (${sc.length} scar${sc.length === 1 ? '' : 's'}), on this wire`);
  assert.equal(get().message?.key, 'scraped', 'and it says so at once');
  const after = []; for (const cm of [30, 50, 70, 90]) { press(cm); after.push(trueV()); }
  assert.ok(after[3] > before[3] * 1.0005, `the drop beyond a scored patch is a little more than it was (${before[3].toFixed(4)} → ${after[3].toFixed(4)} V)`);
  const r = R.readAt(60); assert.match(r.note, /dragged while pressed: wire scraped/); assert.match(R.get().analysis.flags.join(' '), /dragged along while pressed/);
  get().setWire('c20'); R.settle(1); assert.equal(get().p.pw.scars.filter((c) => c.w === 'c20').length, 0, 'a new wire on the board is unscored'); const clean = R.readAt(60); assert.ok(!/scraped/.test(clean.note), 'and its rows say nothing of scraping');
  get().setWire('c23'); R.settle(1); assert.match(R.readAt(60).note, /scraped/, 'put back, the first wire is as scored as it was');
  ok.push(`a jockey dragged while pressed scores the wire where it went over (${sc.length} scar${sc.length === 1 ? '' : 's'} kept with that wire, a step in its resistance); every later row notes it and the notebook says why; a new wire is clean and the old one is scored again when it is put back`);
}

/* ── 6. Readings the notebook will not use ─────────────────────────────────────────────────── */
{
  fresh({}, { slider: 0.15 }); const z0 = get().p.vm.zero;
  get().setEye('centre'); get().setKey(true); get().pressJockey(false); get().setJockey(50); R.settle(3); get().readPotential();
  assert.ok(!last().ok && /jockey lifted/.test(last().note), `jockey lifted: ${last().note}`);
  get().setKey(false); get().pressJockey(true); R.settle(3); get().readPotential(); assert.ok(!last().ok && /plug out/.test(last().note), 'plug out');
  get().setKey(true); get().pressJockey(false); get().setJockey(60); get().pressJockey(true); R.settle(0.4); get().readPotential(); assert.ok(!last().ok && /needle still moving/.test(last().note), `pressed an instant ago: ${last().note}`);
  R.settle(4); get().setSlider(0); R.settle(4);
  press(95, 4); get().readPotential(); const peg = last();
  assert.match(peg.note, /right-hand stop/, `${peg.V} V on the 1 V range presses the right-hand stop`); assert.ok(!peg.ok);
  assert.ok(get().incidents.some((i) => /bent/.test(i.text)), 'and a needle slammed that hard is bent');
  get().pressJockey(false); get().setKey(false); R.settle(4); get().readZero();
  assert.ok(get().p.vm.zero - z0 >= 0.15 && get().p.vm.zero - z0 <= 0.5, `the bent needle’s zero has moved on by ${(get().p.vm.zero - z0).toFixed(2)} div`);
  const a = get().analysis; assert.equal(a.used, 0); assert.match(a.flags[0], /left out/);
  ok.push('a reading with the jockey lifted, the plug out, the needle still moving or against a stop is written down and left out of the fit, with the reason; a needle slammed against its stop is bent and its zero moves');
}

/* ── 7. The wire warms; constantan hardly changes, nichrome does ──────────────────────────── */
{
  const rise = {};
  for (const w of ['c23', 'n23']) {
    fresh({}, { slider: 0.0, zero: false }); get().setWire(w); get().setVmRange(2);
    const R0 = wireR({ ...WIRES[w], L: PW.L }, get().p.pw.T); press(50, 2); R.settle(400);
    const T = get().p.pw.T; const R1 = wireR({ ...WIRES[w], L: PW.L }, T); rise[w] = { dR: R1 / R0 - 1, T, I: wireI() };
    R.readAt(50, { keyOut: false, hold: 1 }); assert.match(last().note, /wire hot/, `${w}: a wire at ${T.toFixed(0)} °C says so in the row`);
  }
  assert.ok(rise.c23.T > 60 && rise.n23.T > 60, `with the rheostat out both wires run hot (${rise.c23.T.toFixed(0)} and ${rise.n23.T.toFixed(0)} °C)`);
  assert.ok(rise.n23.dR > 10 * rise.c23.dR, `constantan’s resistance rose ${(rise.c23.dR * 100).toFixed(2)} %, nichrome’s ${(rise.n23.dR * 100).toFixed(2)} %`);
  fresh({}, { slider: 0.0, zero: false }); press(50, 2);
  assert.ok(get().incidents.some((i) => /carrying .* A and is getting hot/.test(i.text)), 'more than the wire’s rating is noticed');
  R.settle(400); const hot = get().p.pw.T; assert.ok(hot > 60, `the wire reached ${hot.toFixed(0)} °C`); get().setKey(false); get().pressJockey(false); R.settle(600); assert.ok(get().p.pw.T < hot - 20, `with the plug out the wire cools (${hot.toFixed(0)} → ${get().p.pw.T.toFixed(0)} °C)`);
  ok.push(`a wire with current in it warms and says so: at the end of the rheostat constantan 0.61 mm reached ${rise.c23.T.toFixed(0)} °C and its resistance rose ${(rise.c23.dR * 100).toFixed(2)} %, nichrome ${rise.n23.T.toFixed(0)} °C and ${(rise.n23.dR * 100).toFixed(2)} %; an overload is noticed and the wire cools with the plug out`);
}

/* ── 8. The range, and what the notebook says of it ────────────────────────────────────────── */
{
  fresh({}, { slider: 0.15, vm: 0 }); const a1 = R.run();
  fresh({}, { slider: 0.15, vm: 2 }); const a3 = R.run();
  assert.ok(a3.main.dk > 3 * a1.main.dk, `on the 10 V range the slope is uncertain by ${a3.main.dk.toFixed(3)} against ${a1.main.dk.toFixed(3)} V/m on the 1 V range`);
  assert.ok(a3.flags.some((f) => /less than a fifth/.test(f)), 'and the notebook says that the needle was too small'); assert.ok(!a1.flags.some((f) => /less than a fifth/.test(f)), 'but not for the smallest range, which has no smaller one');
  ok.push(`the range matters: the slope's standard error is ${a1.main.dk.toFixed(3)} V/m on the 1 V range and ${a3.main.dk.toFixed(3)} on the 10 V; the notebook says that readings under a fifth of a range that had a smaller one are poor`);
}

/* ── 9. What the notebook tells a student who takes shortcuts ──────────────────────────────── */
{
  const has = (a, re) => a.flags.some((f) => re.test(f));
  fresh({}, { slider: 0.15 }); let a = R.run([20, 50, 80]); assert.ok(has(a, /at least four/), 'three readings: too few');
  fresh({}, { slider: 0.15 }); a = R.run([42, 46, 50, 54, 58]); assert.ok(has(a, /cover \d+ cm of the wire only/), 'five readings bunched round the middle: the slope is poorly determined');
  fresh({}, { slider: 0.15, zero: false }); a = R.run(); assert.ok(has(a, /zero error was not found/), 'no zero noted for the range used');
  fresh({}, { slider: 0.15 }); a = R.run(undefined, { eye: 'left' }); assert.ok(has(a, /eye to one side/), 'readings with the eye to one side');
  const askew = get().rows[3]; fresh({}, { slider: 0.15 }); const sq = R.readAt(55); assert.ok(Math.abs(askew.vd - sq.vd) > 0.2 || Math.abs(askew.pos - sq.pos) > 0.02, 'and they differ from straight on');
  // the plug left in for a long run with the battery running down: the ammeter shows it
  fresh({}, { slider: 0.15 }); a = R.run([10, 25, 40, 55, 70, 85, 99.5], { keyOut: false, hold: 260 });
  assert.ok(a.main.dI > 0.03 && has(a, /current changing/), `the plug left in for ${Math.round(get().t / 60)} minutes: the current fell by ${(a.main.dI * 100).toFixed(1)} % and the notebook says so`);
  ok.push('fewer than four readings, readings bunched into a short stretch, no zero noted, an eye to one side, and a plug left in so long that the battery runs down (the ammeter shows the drift) are each named in the notebook');
}

/* ── 10. The bench keeps its truth until asked; the same seed gives the same bench ────────── */
{
  fresh({}, { slider: 0.15 }); R.run([20, 50, 80]);
  assert.equal(get().revealed, false); const first = JSON.stringify(get().rows);
  get().reveal(); assert.equal(get().revealed, true); const t = get().truth();
  near(t.endA, PW.endA, 0, 'the clamp'); assert.ok(t.scaleZero > 0 && t.ohmPerM > 1.5 && t.ohmPerM < 1.8 && t.Rv === 1000);
  fresh({}, { slider: 0.15 }); R.run([20, 50, 80]); assert.equal(JSON.stringify(get().rows), first, 'the same seed and the same hands give the same notebook');
  get().clearNotebook(); get().reveal(); assert.equal(get().revealed, false, 'nothing to compare with an empty notebook'); assert.equal(get().message.key, 'nothing-yet');
  assert.equal(analyse({ rows: [], zeroRows: [] }).used, EMPTY_ANALYSIS.used);
  get().setKey(true); R.settle(1); assert.equal(machine.state, 'live'); get().setKey(false); R.settle(1); assert.equal(machine.state, 'dead'); get().setKey(true); R.settle(1); assert.equal(machine.state, 'live');
  ok.push('the true values are kept back until `reveal`; the same seed and the same hands give the same notebook; the bench is a machine, dead ⇄ live, that follows the plug');
}

console.log('\nXII-PHY-ACT-A5 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
