/**
 * verify.mjs — XII-PHY-ACT-A4, assembling a circuit from its diagram.
 *
 * The circuit's physics is the kit's (shared/circuit/verify.mjs holds the solver, the meters and the parts to closed forms). Here a student robot works the bench the way the
 * sheet says — makes the circuit with the plug out, checks it against the diagram, notes the zero of each meter, reads V and I at four settings of the slider — and is held to
 * the load. Then each mistake the sheet lists is made on purpose and must do to the circuit, the needles and the notebook what the physics says.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { compareLeads } from '../../../../shared/circuit/diagram.js';
import { DIAGRAM, ALIKE, R_TRUE, analyse, EMPTY_ANALYSIS } from './engine/assembly.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const notebook = () => ({ rows: get().rows, zeroRows: get().zeroRows, liveEdits: get().liveEdits });

const swap = (leads, p, q) => leads.map(([a, b]) => [a === p ? q : a === q ? p : a, b === p ? q : b === q ? p : b]);
const AMMETER_ACROSS = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'load.A'], ['load.B', 'cell.-'], ['am.+', 'load.A'], ['am.-', 'load.B'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
const VOLTMETER_SERIES = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'vm.+'], ['vm.-', 'load.A'], ['load.B', 'cell.-']];
const RHEOSTAT_ENDS = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.B', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']];
const VOLTMETER_ON_RHEOSTAT = [['cell.+', 'key.1'], ['key.2', 'rh.A'], ['rh.C', 'am.+'], ['am.-', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'rh.A'], ['vm.-', 'rh.C']];

/* ── 1. A careful student recovers the load ──────────────────────────────────────────────────── */
{
  const a = R.careful();
  const Rv = 3000; const loaded = (R_TRUE * Rv) / (R_TRUE + Rv);
  rel(a.R, loaded, 0.03, 'R from the slope of V against I');
  assert.equal(a.used, 4, 'four points in the fit'); assert.equal(a.settings, 4, 'at four settings of the slider'); assert.ok(a.byFit, 'the slope is used, the current having been varied');
  assert.deepEqual(a.flags, [], 'a clean notebook has nothing flagged'); assert.ok(Math.abs(a.intercept) < 0.06, `the line passes close to the origin (cuts V at ${(a.intercept * 1000).toFixed(0)} mV)`);
  assert.ok(a.series[0].points.length === 4 && a.series[0].line.length === 2, 'the plot has the points and the fitted line');
  assert.ok(Math.abs(a.vsMarked) < 0.05, 'and the result is within the resistor’s tolerance of its marking');
  const rows = get().rows; assert.ok(rows.every((r) => r.ok && !r.note), 'no row carries a warning');
  const c = get().check; assert.ok(c.same && c.n === 7, 'the check against the diagram agreed');
  ok.push(`a careful student (circuit made with the plug out, checked against the diagram, zeros noted, four slider settings read from the needles) finds the load to ${(100 * (a.R / R_TRUE - 1)).toFixed(1)} % of its true ${R_TRUE} Ω (${(100 * (a.R / loaded - 1)).toFixed(1)} % of what a 3 kΩ voltmeter in parallel makes it, ${loaded.toFixed(2)} Ω), the line cuts V at ${(a.intercept * 1000).toFixed(0)} mV and nothing in the notebook is flagged`);
}

/* ── 2. The diagram and the leads: nets, not lists ──────────────────────────────────────────── */
{
  assert.ok(compareLeads(R.STANDARD, DIAGRAM, { alike: ALIKE }).same, 'the diagram agrees with itself');
  assert.ok(compareLeads(swap(R.STANDARD, 'rh.A', 'rh.B'), DIAGRAM, { alike: ALIKE }).same, 'a rheostat wired from its other end and the slider is the same circuit');
  assert.ok(!compareLeads(swap(R.STANDARD, 'rh.A', 'rh.B'), DIAGRAM).same, 'and it is only the interchangeable ends that make it so');
  const shuffled = [...R.STANDARD].reverse().map(([a, b]) => [b, a]);
  assert.ok(compareLeads(shuffled, DIAGRAM, { alike: ALIKE }).same, 'the order and the direction of the leads do not matter');
  const viaAmmeter = R.STANDARD.map(([a, b]) => (a === 'vm.+' ? ['vm.+', 'am.-'] : [a, b]));
  assert.ok(compareLeads(viaAmmeter, DIAGRAM, { alike: ALIKE }).same, 'a lead to the other post of the same net is the same circuit (the voltmeter taken to the ammeter’s black post)');
  const count = (leads) => { const c = compareLeads(leads, DIAGRAM, { alike: ALIKE }); return [c.missing.length, c.extra.length]; };
  assert.deepEqual(count(AMMETER_ACROSS), [1, 3], 'the ammeter across the resistor: one join missing, three leads that are not in the diagram');
  assert.deepEqual(count(RHEOSTAT_ENDS), [1, 1], 'the rheostat on its two ends: the slider rod is not joined, and the second end is');
  assert.ok(count(VOLTMETER_SERIES)[0] >= 1 && count(VOLTMETER_SERIES)[1] >= 1, 'the voltmeter in series differs from the diagram both ways');
  assert.ok(!compareLeads(swap(R.STANDARD, 'am.+', 'am.-'), DIAGRAM, { alike: ALIKE }).same, 'a reversed ammeter is not the diagram’s circuit');
  assert.ok(!compareLeads(swap(R.STANDARD, 'vm.+', 'vm.-'), DIAGRAM, { alike: ALIKE }).same, 'nor a reversed voltmeter');
  assert.ok(!compareLeads([], DIAGRAM, { alike: ALIKE }).same && compareLeads([], DIAGRAM).missing.length === DIAGRAM.length, 'an empty bench has every join to make');
  R.fresh(); R.wireUp(AMMETER_ACROSS); get().checkDiagram();
  assert.equal(get().message.key, 'check-differs', 'the bench says that the leads differ'); assert.match(get().message.detail, /Not joined yet: .*Ammeter −.*Resistor.*Joined, but not in the diagram: /, 'and says which, by name');
  assert.ok(get().check.missing.length === 1, 'the panel has the missing join to show');
  R.fresh(); get().checkDiagram(); assert.equal(get().message.key, 'check-bare', 'nothing fixed, nothing to check');
  ok.push('the diagram is compared as nets, not as lists: lead order, direction, either end of the rheostat winding and the other post of a net are all the same circuit; an ammeter across the resistor is one join missing and three leads too many, a voltmeter in series differs both ways, a reversed meter is not the diagram’s, and the bench says which joins, by name');
}

/* ── 3. Wiring mistakes: each does what the circuit says ───────────────────────────────────────── */
{
  /* the ammeter across the resistor, rheostat nearly out */
  R.fresh(); R.wireUp(AMMETER_ACROSS); get().setSlider(0); get().setKey(true); R.settle(3);
  assert.equal(get().power, 'tripped', 'an ammeter across the resistor with the rheostat out burns'); assert.ok(get().p.am.burnt, 'the ammeter is the thing that burnt');
  assert.match(get().incidents.find((i) => i.trip).text, /ammeter has burnt out/, 'and the failure is named');
  /* with 3 Ω of rheostat the ammeter survives, but its needle is slammed and bent */
  R.fresh(); R.wireUp(AMMETER_ACROSS); get().setSlider(0.1); get().setKey(true); R.settle(3);
  assert.notEqual(get().power, 'tripped', 'with 3 Ω of rheostat the ammeter is not burnt'); assert.equal(get().readDial('am').stop, 'high', 'but its needle is slammed against the right-hand stop');
  assert.ok(get().incidents.some((i) => /bent/.test(i.text)), 'and bent'); assert.equal(get().incidents.filter((i) => /bent/.test(i.text)).length, 1, 'once');
  /* with 9 Ω: slammed, the voltmeter across the short reads almost nothing */
  R.fresh(); R.wireUp(AMMETER_ACROSS); get().setSlider(0.3); get().setKey(true); R.settle(3);
  assert.equal(get().readDial('am').stop, 'high', 'with 9 Ω of rheostat the needle is against the right-hand stop');
  const Iam = get().sol.cur['am:R']; const Iload = get().sol.cur['load:R']; assert.ok(Iam > 15 * Iload, `almost all the current (${(Iam * 1000).toFixed(0)} mA) goes through the ammeter, ${(Iload * 1000).toFixed(1)} mA through the resistor`);
  const vAcross = get().sol.node['vm.+'] - get().sol.node['vm.-']; assert.ok(Math.abs(vAcross) < 0.5, `the voltmeter across the short reads ${vAcross.toFixed(2)} V of a 3 V battery: almost nothing`);
  ok.push(`an ammeter across the resistor is a short circuit: with the rheostat out it burns out and the failure is named, with 3 Ω in it the needle is slammed and bent, with 9 Ω ${(Iam * 1000).toFixed(0)} mA goes through the ammeter and ${(Iload * 1000).toFixed(1)} mA through the resistor, and the voltmeter across them reads ${vAcross.toFixed(2)} V of the battery's 3 V`);

  /* the voltmeter in series */
  R.fresh(); R.wireUp(VOLTMETER_SERIES); get().setSlider(0.2); get().setKey(true); R.settle(5);
  const v = get().readDial('vm'); const a2 = get().readDial('am');
  const iSeries = get().sol.cur['load:R']; assert.ok(iSeries < 1.2e-3, `a voltmeter in series passes about a milliampere (${(iSeries * 1000).toFixed(2)} mA)`);
  near(v.value, 3.0, 0.1, 'and has nearly all the battery across itself'); assert.ok(a2.div < 0.6, 'while the ammeter hardly moves');
  /* the rheostat joined A and B */
  R.fresh(); R.wireUp(RHEOSTAT_ENDS); get().setKey(true); get().setSlider(0.05); R.settle(3); const i1 = get().sol.cur['load:R']; get().setSlider(0.95); R.settle(3); const i2 = get().sol.cur['load:R'];
  near(i1 / i2, 1, 1e-3, 'a rheostat wired from A to the other end: the slider does nothing');
  R.fresh(); R.wireUp(); get().setKey(true); get().setSlider(0.05); R.settle(3); const j1 = get().sol.cur['load:R']; get().setSlider(0.95); R.settle(3); const j2 = get().sol.cur['load:R'];
  assert.ok(j1 > 1.8 * j2, `wired from A and the slider rod it does: ${(j1 * 1000).toFixed(0)} mA to ${(j2 * 1000).toFixed(0)} mA`);
  ok.push(`a voltmeter in series passes ${(iSeries * 1000).toFixed(1)} mA, shows the battery (${v.value.toFixed(2)} V) and the ammeter is still at its zero; a rheostat joined from end to end gives ${(i1 * 1000).toFixed(0)} mA at either slider position, joined from an end and the slider rod it gives ${(j1 * 1000).toFixed(0)} to ${(j2 * 1000).toFixed(0)} mA`);

  /* a meter the wrong way round */
  R.fresh(); R.wireUp(swap(R.STANDARD, 'am.+', 'am.-')); get().setSlider(0.5); get().setKey(true); R.settle(4); get().readMeters();
  const rev = get().rows.at(-1); assert.ok(!rev.ok && /left-hand stop/.test(rev.note), `a reversed ammeter presses its stop and the row says so (“${rev.note}”)`);
  assert.equal(get().analysis.used, 0, 'such a row is left out of the fit'); assert.ok(get().analysis.flags.some((f) => /left out/.test(f)), 'which the notebook says');
  assert.ok(get().p.vm.theta > 5, 'the voltmeter, the right way round, reads');
  R.fresh(); R.wireUp(swap(R.STANDARD, 'vm.+', 'vm.-')); get().setSlider(0.5); get().setKey(true); R.settle(4); get().readMeters();
  assert.ok(!get().rows.at(-1).ok && /left-hand stop/.test(get().rows.at(-1).note), 'a reversed voltmeter does the same');
  ok.push('a meter the wrong way round presses the left-hand stop, the row says so and is left out of the fit with the notebook saying that it was');
}

/* ── 4. Leave a step out and the notebook says so ────────────────────────────────────────────── */
{
  R.careful(); const good = analyse(notebook());
  const noZeros = analyse({ ...notebook(), zeroRows: [] });
  assert.ok(noZeros.flags.some((f) => /zero error of a meter was not found/.test(f)), 'no zeros noted: said');
  rel(noZeros.R, good.R, 0.03, 'the slope hardly cares about a zero error in I and V'); assert.ok(Math.abs(noZeros.Rmean / good.Rmean - 1) > Math.abs(noZeros.R / good.R - 1), 'but the mean of V/I point by point does');
  /* one setting only */
  R.fresh(); R.wireUp(); R.zeros(); R.readings({ sliders: [0.5, 0.5, 0.5] }); let a = get().analysis;
  assert.ok(a.flags.some((f) => /one place only/.test(f)), 'three readings at one setting: the notebook says the slider was at one place'); assert.ok(a.flags.some((f) => /hardly changed/.test(f)), 'and that the current hardly changed');
  R.fresh(); R.wireUp(); R.zeros(); R.readings({ sliders: [0.5] }); assert.ok(get().analysis.flags.some((f) => /One reading/.test(f)), 'one reading: said');
  /* rheostat A–B */
  R.fresh(); R.wireUp(RHEOSTAT_ENDS); R.zeros(); R.readings(); a = get().analysis;
  assert.ok(a.flags.some((f) => /hardly changed/.test(f)) && a.flags.some((f) => /how the rheostat is wired/.test(f)), 'a rheostat that does nothing: the readings show it and the notebook says so');
  /* a smaller needle than a fifth */
  R.fresh(); R.wireUp(); R.zeros(); get().setAmRange(1); get().setVmRange(1); R.zeros(); R.readings(); a = get().analysis;
  assert.ok(a.flags.some((f) => /less than a fifth/.test(f)), 'the largest ranges give needles under a fifth of the scale: said');
  /* an eye to one side */
  R.fresh(); R.wireUp(); R.zeros(); get().setEye('right'); R.readings(); a = get().analysis; assert.ok(a.flags.some((f) => /eye to one side/.test(f)), 'an eye to one side: said');
  /* a voltmeter across the rheostat: not the load */
  R.fresh(); R.wireUp(VOLTMETER_ON_RHEOSTAT); R.zeros(); R.readings(); a = get().analysis;
  assert.ok(Math.abs(a.vsMarked) > 0.2 && a.flags.some((f) => /below the 22 Ω marked/.test(f)), `a voltmeter across the rheostat gives V/I of ${a.R.toFixed(1)} Ω: well off the marking, and the notebook says so`);
  /* a lead fixed with the plug in */
  R.fresh(); R.wireUp(R.STANDARD.slice(0, 6)); get().setSlider(1); get().setKey(true); get().connect('vm.-', 'load.B'); assert.equal(get().liveEdits, 1, 'a lead fixed with the plug in is counted');
  get().disconnect(get().leads.at(-1).id); assert.equal(get().liveEdits, 2, 'and one taken off');
  R.settle(3); get().setKey(false); R.zeros(); R.readings();
  assert.ok(get().analysis.flags.some((f) => /with the plug in/.test(f)), 'and the notebook says so'); get().reset(); assert.equal(get().liveEdits, 2, 'a fresh bench keeps it with the notebook'); get().clearNotebook(); assert.equal(get().liveEdits, 0, 'and clearing the notebook clears it');
  ok.push('leave a step out and it is in the notebook: no zeros (the slope hardly cares, the mean of V/I does), one slider setting, a rheostat that does nothing, the largest ranges, an eye to one side, a voltmeter across the wrong thing (V/I far from the 22 Ω marked), a lead moved with the plug in');
}

/* ── 5. The honest meters ───────────────────────────────────────────────────────────────────── */
{
  R.fresh(); R.wireUp(); get().setSlider(0.4); get().setKey(true); R.settle(5);
  const reads = (eye) => { get().setEye(eye); return Array.from({ length: 30 }, () => get().readDial('am').div).reduce((x, y) => x + y, 0) / 30; };
  const c = reads('centre'); near(reads('right') - c, 0.5, 0.12, 'an eye to the right reads half a division high'); near(c - reads('left'), 0.5, 0.12, 'an eye to the left, half a division low'); get().setEye('centre');
  R.settle(1); const t = get().truth(); const I = get().sol.cur['load:R']; const V = get().sol.node['vm.+'] - get().sol.node['vm.-'];
  near(V / I - t.R, 0, 0.05, 'the current through the resistor itself gives the resistor: V/I = R');
  near(get().sol.cur['am:R'] - (I + V / t.Rv), 0, 1e-4, 'the ammeter carries the resistor’s current and the voltmeter’s as well');
  near(V / get().sol.cur['am:R'] - t.loaded, 0, 0.05, 'so V over the ammeter’s current is the resistor and the voltmeter in parallel');
  /* the cell runs down only if the drain is long: not in a few readings, but in minutes at a short */
  R.fresh(); R.wireUp(AMMETER_ACROSS); get().setSlider(0.3); get().setRange('am', 1); get().setKey(true); const e0 = get().sol.node['cell.+'] - get().sol.node['cell.-']; get().setSpeed(30); R.settle(1); get().advance(1200);
  const e1 = get().sol.node['cell.+'] - get().sol.node['cell.-']; assert.ok(e1 < e0 - 0.02, `a battery short-circuited for twenty minutes runs down: ${e0.toFixed(3)} V to ${e1.toFixed(3)} V at its terminals`);
  ok.push('the eye matters (half a division either way); V over the ammeter’s current is the resistor with the voltmeter in parallel, as the circuit says, not the resistor alone; a short-circuited battery polarises and runs down');
}

/* ── 6. The rest of the bench ───────────────────────────────────────────────────────────────── */
{
  R.fresh(); get().reveal(); assert.equal(get().revealed, false, 'the true values are not given before there are readings'); assert.equal(get().message.key, 'nothing-yet');
  R.careful(); get().reveal(); assert.equal(get().revealed, true, 'asked for after readings');
  const t = get().truth(); near(t.R, R_TRUE, 1e-12, 'the truth carries the resistor');
  /* zeros taken with the current on */
  R.fresh(); R.wireUp(); get().setSlider(0.3); get().setKey(true); R.settle(4); get().readZeros();
  assert.ok(get().zeroRows.every((z) => z.current), 'a zero read with current flowing is written down as it is'); assert.ok(get().analysis.flags.some((f) => /read with current flowing/.test(f)), 'and the notebook says it is not the zero error');
  /* the notebook survives a fresh bench, the same seed gives the same instruments and numbers */
  R.careful(); const R1 = get().analysis.R; const zeroA = get().p.am.zero; get().reset();
  assert.equal(get().rows.length, 4, 'a fresh bench keeps the notebook'); assert.equal(get().leads.length, 0, 'and loses the leads'); near(get().p.am.zero, zeroA, 1e-12, 'with the same meters (same zero error)'); near(get().analysis.R, R1, 1e-12, 'and the same R from it');
  const x = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.ia, r.vd])); })(); const y = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.ia, r.vd])); })();
  assert.equal(x, y, 'the same actions give the same readings');
  assert.equal(analyse({ rows: [], zeroRows: [], liveEdits: 0 }).used, EMPTY_ANALYSIS.used, 'an empty notebook comes to nothing');
  ok.push('the true values are asked for only after readings; a zero read with current flowing is written as it is and said not to be a zero; a fresh bench keeps the notebook and the same meters; the same actions give the same notebook');
}

console.log('XII-PHY-ACT-A4 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
