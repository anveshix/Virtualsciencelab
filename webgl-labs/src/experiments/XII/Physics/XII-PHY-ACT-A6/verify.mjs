/**
 * verify.mjs — XII-PHY-ACT-A6, finding and correcting the fault in a circuit.
 *
 * The circuit's physics is the kit's (shared/circuit/verify.mjs). Here each of the six boards is put on the bench and read the way the sheet says — as found, the slider
 * moved, the plug out — and must do what its fault says; the hypothesis engine that judges a student's diagnosis is held to those same readings over several deals,
 * ranges and eye positions; the bench test of a mended board is held to the circuit; and every shortcut the sheet lists is taken on purpose.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { FAULTS, FAULT, STANDARD, dealBoards, boardLeads, explains, benchTest, analyse, AM, VM } from './engine/faults.js';
import { boardMachine, machine } from './engine/useFaults.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const at = (fault) => dealBoards(get().deal).find((b) => b.fault === fault).k;
const last = () => get().rows.at(-1);
const readAt = (o = {}) => { if (o.x !== undefined) get().setSlider(o.x); if (o.closed !== undefined) get().setKey(o.closed); R.settle(o.hold ?? 4); get().readMeters(); return last(); };

/* ── 1. Each board does what its fault says ──────────────────────────────────────────────────── */
{
  R.fresh();
  get().loadBoard(at('ammeterParallel')); let a = readAt({ x: 0.5, hold: 1 });
  assert.equal(a.stopA, 'high', 'ammeter across the resistor: the needle is pegged at the end of its scale'); assert.ok(a.V < 0.5, `and the voltmeter across the same two points reads ${a.V} V: almost nothing`);
  a = readAt({ x: 0.9 }); assert.ok(!a.stopA && a.I > 0.1 && a.V / a.I < 2.5, `with the rheostat in, the ammeter reads ${a.I} A and V/I is ${(a.V / a.I).toFixed(1)} Ω — the ammeter's own, not the resistor's 22`);
  a = readAt({ closed: false }); assert.ok(Math.abs(a.I) < 0.003 && Math.abs(a.V) < 0.15, 'and with the plug out both fall to zero');
  get().loadBoard(at('ammeterParallel')); get().setSlider(0); R.settle(3);
  assert.equal(get().power, 'tripped', 'the slider pushed to the end of an ammeter across the resistor burns the ammeter'); assert.ok(get().p.am.burnt && /burnt out/.test(get().incidents.find((i) => i.trip).text), 'and the failure is named');
  get().setSlider(0.5); get().replace(); R.settle(3); assert.notEqual(get().power, 'tripped', 'a new ammeter at half the rheostat survives'); get().setSlider(0); R.settle(3); assert.equal(get().power, 'tripped', 'and burns again at the end: what caused it is still wired');
  ok.push('ammeter across the resistor: needle pegged and the voltmeter across the same posts reads 0.2 V at half the rheostat; at 18 Ω in, V/I is the ammeter’s own ~1.1 Ω; the plug out kills both; the slider pushed to the end burns the ammeter (named), and a new one burns again');

  get().loadBoard(at('voltmeterSeries')); a = readAt({ x: 0.5, hold: 1 });
  assert.ok(a.I < 0.002 && a.V > 2.7, `voltmeter in the path: ${a.I} A and ${a.V} V — no current and nearly the whole 3 V`);
  const v1 = readAt({ x: 0.1 }).V; const v2 = readAt({ x: 0.9 }).V; near(v1, v2, 0.1, 'and the slider changes nothing');
  a = readAt({ closed: false }); assert.ok(Math.abs(a.V) < 0.15, 'with the plug out the voltmeter falls to zero');
  ok.push('voltmeter in the path: a milliampere and 2.9 V of the 3 V, the slider changes nothing, the plug out kills it');

  get().loadBoard(at('cellReversed')); a = readAt({ x: 0.5, hold: 1 });
  assert.equal(a.stopA, 'low'); assert.equal(a.stopV, 'low'); assert.ok(!a.ok && /left-hand stop/.test(a.note), 'battery reversed: both needles press the left-hand pin, and the row says so');
  a = readAt({ x: 0.9 }); assert.equal(a.stopV, 'low', 'wherever the slider is'); a = readAt({ closed: false }); assert.ok(!a.stopA && !a.stopV, 'with the plug out they come off the pins');
  ok.push('battery reversed: both needles against the left-hand pin at any slider position, off it with the plug out');

  get().loadBoard(at('keyShorted')); a = readAt({ x: 0.5, hold: 1 });
  assert.ok(a.I > 0.07 && a.V > 1.5 && !a.stopA, 'wire round the key: the readings with the plug in are sensible');
  const hi = readAt({ x: 0.1 }).I; const lo = readAt({ x: 0.9 }).I; assert.ok(hi > 1.4 * lo, 'the slider works');
  a = readAt({ x: 0.5, closed: false }); assert.ok(a.I > 0.07 && a.V > 1.5, `and with the plug OUT they do not fall (${a.I} A, ${a.V} V)`); assert.equal(get().power, 'live', 'the bench is live with the plug out');
  ok.push('wire round the key: sensible readings, the slider works, and the readings survive the plug being taken out');

  get().loadBoard(at('rheostatFull')); a = readAt({ x: 0.5, hold: 1 });
  assert.ok(a.I > 0.05 && a.V > 1 && !a.stopA, 'rheostat joined by its two ends: sensible readings');
  const r1 = readAt({ x: 0.1 }); const r2 = readAt({ x: 0.9 }); near(r1.I, r2.I, 0.002, 'the slider changes the current by'); near(r1.V, r2.V, 0.03, 'and the voltage by');
  a = readAt({ closed: false }); assert.ok(Math.abs(a.I) < 0.003, 'with the plug out it is dead');
  ok.push('rheostat joined end to end: sensible readings that never change when the slider is moved');

  get().loadBoard(at('openLead')); a = readAt({ x: 0.5, hold: 1 });
  assert.ok(Math.abs(a.I) < 0.003 && Math.abs(a.V) < 0.15, `broken lead: both meters at zero with the plug in (${a.I} A, ${a.V} V)`); assert.equal(get().power, 'dead', 'the bench is dead');
  assert.equal(get().leads.length, 7, 'every lead is on the board'); assert.equal(get().leads.filter((l) => l.broken).length, 1, 'one of them has a break in it'); assert.ok(!get().leads.some((l) => !l.a || !l.b), 'which looks like any other');
  const same = readAt({ x: 0.9 }); assert.ok(Math.abs(same.I) < 0.003, 'the slider changes nothing'); readAt({ closed: false }); assert.ok(Math.abs(last().I) < 0.003, 'neither does the plug');
  ok.push('broken lead: both meters at zero with the plug in at any slider, nothing changes with the plug, all seven leads are on the board and one is broken inside');
}

/* ── 2. The hypotheses are held to the bench: over deals, ranges and an eye to either side ─────── */
{
  let boards = 0; let unique = 0;
  for (let d = 1; d <= 6; d += 1) {
    R.deal(d);
    for (let k = 1; k <= 6; k += 1) {
      const truth = get().truth()[k - 1].fault;
      R.look(k);
      for (const eye of ['left', 'right']) { get().setEye(eye); get().setAmRange(1); get().setVmRange(1); for (const x of [0.5, 0.9]) { get().setSlider(x); R.settle(3); get().readMeters(); } get().setAmRange(0); get().setVmRange(0); }
      get().setEye('centre');
      const rows = get().rows.filter((r) => r.board === k && !r.burnt);
      const bad = rows.filter((r) => !explains(truth, r)); assert.equal(bad.length, 0, `deal ${d} board ${k} (${truth}): the true fault explains every reading — row ${bad[0]?.n} (${bad[0]?.plug}, x=${bad[0]?.slider}, ranges ${bad[0]?.rangeA}/${bad[0]?.rangeV}, I=${bad[0]?.I}, V=${bad[0]?.V}) does not`);
      boards += 1;
      const c = rows.length ? FAULTS.map((f) => f.id).filter((id) => rows.every((r) => explains(id, r))) : [];
      if (c.length === 1 && c[0] === truth) unique += 1;
    }
  }
  assert.equal(unique, boards, 'and a student who has looked as the sheet says (as found, slider, plug out, and the other ranges) is left with that fault alone');
  ok.push(`${boards} boards over six deals, read as found, with the slider moved, with the plug out, on the other ranges and with the eye to either side: the true fault explains every reading and is the only fault that does`);
}

/* ── 3. The bench test of a mended board ───────────────────────────────────────────────────────── */
{
  R.deal(1);
  for (const b of dealBoards(1)) {
    const t = benchTest(boardLeads(b)); assert.ok(!t.sound && t.checks.some((c) => !c.ok), `${b.fault}: a board as found fails the bench test`);
    R.look(b.k); R.diagnose(b.fault); assert.equal(get().phase, 'faulty', 'and the board is `faulty`'); const swaps = R.mend(b.fault);
    assert.equal(get().phase, 'working', `${b.fault}: mended, the board is \`working\``); assert.ok(get().test.sound && get().test.checks.every((c) => c.ok), 'and every check passes'); assert.equal(get().records[b.k].mended, true, 'and it is recorded');
    if (b.fault === 'openLead') assert.ok(swaps >= 1 && swaps <= 5, `found by swapping the loop's leads one at a time (${swaps} swaps)`);
  }
  assert.ok(benchTest(boardLeads({ fault: 'keyShorted' }).filter((l) => !(l.a === 'key.1' && l.b === 'key.2'))).sound, 'the sheet’s own circuit passes');
  const series = [['cell.+', 'key.1'], ['key.2', 'am.+'], ['am.-', 'rh.A'], ['rh.C', 'load.A'], ['load.B', 'cell.-'], ['vm.+', 'load.A'], ['vm.-', 'load.B']].map(([a, b], i) => ({ id: i + 1, a, b }));
  assert.ok(benchTest(series).sound, 'a different order round the loop (ammeter before the rheostat) is the same circuit, and passes: the test judges the physics, not a drawing');
  const acrossRh = STANDARD.map(([a, b], i) => ({ id: i + 1, a: a === 'vm.+' ? 'rh.A' : a, b: b === 'vm.+' ? 'rh.A' : b })).map((l, i) => (STANDARD[i][0] === 'vm.-' || STANDARD[i][1] === 'vm.-' ? { ...l, a: l.a === 'vm.-' ? 'rh.C' : l.a, b: l.b === 'vm.-' ? 'rh.C' : l.b } : l));
  const t = benchTest(acrossRh); assert.ok(!t.sound && !t.checks.find((c) => c.id === 'across').ok, 'a voltmeter across the rheostat is not across the resistor, and fails that check alone');
  R.look(1); R.diagnose(FAULTS[0].id); get().disconnect(get().leads[0].id); assert.equal(get().phase, 'faulty', 'a board that is mended and then broken again is `faulty` again'); assert.ok(get().edits >= 1);
  ok.push('a board as found fails the bench test and its mending passes every check, whichever fault it had (a broken lead by swapping the loop’s leads, at most five); a different order round the loop passes too and a voltmeter across the rheostat fails only the check on the resistor; break it again and it is faulty again');
}

/* ── 4. The verdict: right or wrong, and advice from the notebook alone ──────────────────────── */
{
  R.deal(2); const boards = dealBoards(2); let leaks = 0; let said = 0;
  for (const b of boards) {
    R.look(b.k);
    for (const f of FAULTS) {
      if (f.id === b.fault) continue;
      get().setDiagnosis(f.id); get().diagnose(); const m = get().message;
      assert.equal(m.key, 'wrong', `board ${b.k} (${b.fault}) said to be ${f.id}: wrong`);
      const text = `${m.title} ${m.detail}`; said += 1;
      assert.match(m.detail, /does not fit|fits another fault|Nothing in your notebook/, 'the advice says what in the notebook does not fit');
      if (text.includes(FAULT[b.fault].short) || text.includes(FAULT[b.fault].label)) leaks += 1;
    }
    get().setDiagnosis(b.fault); get().diagnose(); assert.equal(get().message.key, 'right', `board ${b.k}: the true fault is right`);
  }
  assert.equal(leaks, 0, `none of ${said} wrong answers was told what the fault is`);
  R.fresh(); get().loadBoard(2); get().setDiagnosis('openLead'); get().diagnose(); assert.match(get().message.detail, /Nothing in your notebook for this board was read with the plug in/, 'a diagnosis with nothing written down is sent back to the meters');
  get().setDiagnosis(''); get().diagnose(); assert.equal(get().message.key, 'choose', 'and an empty choice is not an answer');
  /* qualitative: only the slider at one end read — the rheostat fault and a wire round the key cannot be told apart without another reading */
  R.deal(1); const k = at('keyShorted'); get().loadBoard(k); get().setSlider(0.9); R.settle(3); get().readMeters();
  get().setDiagnosis('rheostatFull'); get().diagnose(); assert.equal(get().message.key, 'wrong'); assert.match(get().message.detail, /fits that, and fits another fault too\. A reading with the plug out/, 'a reading that two faults share: told that it fits another, and which test would separate them');
  get().setDiagnosis('keyShorted'); get().diagnose(); assert.equal(get().message.key, 'right'); assert.equal(get().records[k].ambiguous, true, 'right, but not shown');
  assert.ok(get().analysis.flags.some((f) => /right, but what you had written down fitted another fault/.test(f)), 'which the notebook says');
  R.fresh(); get().loadBoard(k); R.look(k); get().setDiagnosis('keyShorted'); get().diagnose(); assert.equal(get().records[k].ambiguous, false, 'with the plug-out reading it is shown');
  ok.push(`${said} wrong answers on six boards were all refused with a row that does not fit, or the test that is missing, and none was told what the fault is; every true fault was accepted; no readings, no diagnosis; two faults that share a reading are told apart only by the missing test (plug out), and a right answer from that reading is flagged as not shown`);
}

/* ── 5. The sheet's shortcuts are each in the notebook ──────────────────────────────────────── */
{
  R.fresh(); R.look(1); get().setDiagnosis(dealBoards(0)[0].fault); get().diagnose();
  assert.ok(get().analysis.flags.some((f) => /diagnosed: the sheet asks for at least three/.test(f)), 'one board: the sheet asks for three');
  /* leads changed before the diagnosis */
  R.fresh(); get().loadBoard(3); get().disconnect(get().leads[0].id); get().connect(get().leads[0]?.a ?? 'cell.+', 'key.1'); get().readMeters();
  assert.ok(last().edited && /after changes/.test(last().note), 'a row read after the leads were changed says so');
  const t3 = dealBoards(0)[2].fault; const w3 = FAULTS.map((f) => f.id).find((id) => id !== t3);
  get().setDiagnosis(w3); get().diagnose(); assert.match(get().message.detail, /Nothing in your notebook for this board was read with the plug in/, 'a row read after changes is not held against the fault as found: with nothing else, the student is sent back to the meters');
  get().setDiagnosis(t3); get().diagnose(); assert.equal(get().message.key, 'right');
  assert.ok(get().analysis.flags.some((f) => /Board 3: \d lead.* changed before the diagnosis/.test(f)), 'and the diagnosis made after changing leads is flagged: the evidence went with them');
  /* three guesses */
  R.fresh(); R.look(2); const truth = dealBoards(0)[1].fault; const wrong = FAULTS.map((f) => f.id).filter((id) => id !== truth);
  for (const id of wrong.slice(0, 3)) { get().setDiagnosis(id); get().diagnose(); }
  assert.ok(get().analysis.flags.some((f) => /3 guesses and still wrong/.test(f)), 'three wrong guesses in a row are called what they are');
  get().setDiagnosis(truth); get().diagnose(); assert.equal(get().records[2].attempts.length, 4); assert.ok(get().analysis.flags.some((f) => /it took 4 tries/.test(f)), 'and when it is finally right, that it took four');
  near(get().analysis.accuracy, 1, 1e-9, 'diagnostic accuracy is of boards diagnosed, right in the end'); assert.equal(get().analysis.firstTry, 0, 'but not at the first try');
  /* no reading with the plug in */
  R.fresh(); get().loadBoard(1); get().setKey(false); R.settle(2); get().readMeters(); get().setDiagnosis('openLead'); get().diagnose();
  assert.ok(get().analysis.flags.some((f) => /Board 1: diagnosed with no reading taken with the plug in/.test(f)), 'a diagnosis without a plug-in reading is flagged');
  ok.push('one board diagnosed (the sheet asks for three), leads changed before the diagnosis (the rows after that are marked and not held against the fault as found), three guesses and then four tries, and a diagnosis with no reading taken with the plug in — each is in the notebook');
}

/* ── 6. The rest of the bench ───────────────────────────────────────────────────────────────── */
{
  R.fresh(); get().reveal(); assert.equal(get().revealed, false, 'the true faults are not given before there is a notebook'); assert.equal(get().message.key, 'nothing-yet');
  R.look(1); get().reveal(); assert.equal(get().revealed, true, 'asked for after readings'); const t = get().truth(); assert.equal(t.length, 6); assert.ok(t.every((b) => b.label), 'the truth carries the six faults'); assert.equal(t.find((b) => b.fault === 'openLead').lead.includes(' to '), true, 'and for the broken lead, which one');
  assert.equal(new Set(t.map((b) => b.fault)).size, 6, 'each board has a different fault');
  const d0 = dealBoards(0).map((b) => b.fault).join(); const d1 = dealBoards(1).map((b) => b.fault).join(); assert.notEqual(d0, d1, 'another deal puts the faults on other boards');
  R.deal(4); assert.equal(get().rows.length, 0, 'a new deal starts an empty notebook'); assert.equal(get().revealed, false);
  /* machines */
  assert.equal(machine.state, get().truth()[0].fault === 'openLead' ? 'dead' : 'live', 'the bench machine follows the circuit');
  get().loadBoard(at('openLead')); assert.equal(machine.state, 'dead', 'a broken lead: nothing flows'); get().loadBoard(at('keyShorted')); get().setKey(false); R.settle(2); assert.equal(machine.state, 'live', 'a wire round the key: live with the plug out');
  assert.equal(boardMachine.state, 'faulty'); get().loadBoard(1); assert.equal(boardMachine.state, 'faulty', 'a board put on the bench is faulty');
  /* determinism */
  const run = () => { R.deal(1); R.look(3); R.look(5); return JSON.stringify(get().rows.map((r) => [r.ia, r.vd, r.stopA, r.stopV])); };
  assert.equal(run(), run(), 'the same actions give the same readings');
  assert.equal(analyse({ rows: [], records: {} }).diagnosed, 0, 'an empty notebook comes to nothing');
  ok.push('the true faults are asked for only after readings, each board has a different one and another deal moves them, a broken lead is named, the bench machine follows the circuit (a wire round the key is live with the plug out), the board machine starts faulty, and the same actions give the same notebook');
}

console.log('XII-PHY-ACT-A6 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
void AM; void VM;
