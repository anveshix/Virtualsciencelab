/**
 * verify.mjs — XII-PHY-A05, the conversion of a galvanometer into an ammeter or a voltmeter.
 *
 * The circuit is the kit's (shared/circuit/verify.mjs holds the solver, the parts and the needle to closed forms); here the sheet's arithmetic is held to the formulas, the test circuits
 * to the resistances written out by hand, the shunt board to ρ L / A and to what a few millimetres of clamp and a pair of heavy leads do to a shunt of a fraction of an ohm, a student
 * robot — working out S or R from its own G and k, comparing with the standard meter, trimming what it made — to the agreement a careful student should reach, and then each mistake is
 * made on purpose (no shunt, no resistance, the wrong range, an overrun standard meter, a rest not noted, a copper shunt left to warm) and must change the numbers or the notebook as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { plan, convertedAs, SPOOLS, CFG, DEFS } from './engine/conversion.js';
import { shuntR, wireR } from '../../../../shared/circuit/parts.js';
import { GALVS, CELLS, RB, DIVS } from '../../../../shared/galv/galvKit.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const f = (x, d = 2) => x.toFixed(d);
const fresh = () => { get().reset(); get().clearRows(); get().setSpeed(1); };
const part = (id) => DEFS.find((d) => d.id === id);
const SW = part('sw');
const tapAll = () => { get().tapMeter('g'); get().tapMeter('sa'); get().tapMeter('sv'); };

/* ── 1. The sheet's arithmetic ─────────────────────────────────────────────────────────────── */
{
  const G = 60; const k = 26;
  const pa = plan({ mode: 'ammeter', target: 1, G, kuA: k }); const pv = plan({ mode: 'voltmeter', target: 3, G, kuA: k });
  near(pa.Ig, 780e-6, 1e-12, 'Ig = n k = 30 × 26 µA = 780 µA');
  near(pa.need, (780e-6 * 60) / (1 - 780e-6), 1e-12, 'S = Ig G / (I − Ig)'); near(pa.need, 0.0468, 0.0001, 'and that is the 0.0468 Ω the sheet gives for 1 A');
  near(pa.Rmeter, (G * pa.need) / (G + pa.need), 1e-12, 'the finished ammeter is G and S in parallel'); assert.ok(pa.ok);
  near(pv.need, 3 / 780e-6 - 60, 1e-9, 'R = V / Ig − G'); near(pv.need, 3786, 0.5, 'which is the 3786 Ω of the sheet'); near(pv.Rmeter, 3 / 780e-6, 1e-9, 'the finished voltmeter is V / Ig in all');
  const lo = plan({ mode: 'ammeter', target: 0.0005, G, kuA: k }); const lv = plan({ mode: 'voltmeter', target: 0.03, G, kuA: k });
  assert.ok(!lo.ok && lo.need < 0 && !lv.ok && lv.need < 0 && Number.isNaN(lo.Rmeter), 'a range below what the coil takes for itself (0.5 mA, 0.03 V) comes out a negative shunt or a negative resistance, and is said to be impossible');
  rel(plan({ mode: 'ammeter', target: 0.5, G, kuA: k }).need / pa.need, (1 - 780e-6) / (0.5 - 780e-6), 1e-9, 'half the range, about twice the shunt');
  ok.push(`the sheet's arithmetic: Ig = n k = ${f(pa.Ig * 1e6, 0)} µA, S = Ig G / (I − Ig) = ${f(pa.need, 4)} Ω for 1 A, R = V / Ig − G = ${f(pv.need, 0)} Ω for 3 V, the finished meters ${f(pa.Rmeter, 4)} Ω and ${f(pv.Rmeter, 0)} Ω; a range below the coil's own is a negative shunt and is refused`);
}

/* ── 2. The shunt board: ρ L / A, the label, the clamps ──────────────────────────────────────── */
{
  const m = SPOOLS.m122; const L = 0.1; const wire = wireR({ rho: m.rho, alpha: m.alpha, d: m.d, L }, 20);
  near(shuntR(SW, { which: 'm122', L, T: 20 }), wire + 2 * SW.contact + SW.link, 1e-12, 'the board is the wire, two clamps and a strip');
  near(wire, (m.rho * L) / ((Math.PI * m.d * m.d) / 4), 1e-12, 'the wire is ρ L / (π d² / 4)');
  assert.ok(Math.abs(m.perM / (wire / L) - 1) > 0.002 && Math.abs(m.perM / (wire / L) - 1) < 0.03, 'the label on the spool is a little off what the wire is (a per cent or so)');
  const c = SPOOLS.c046; const w20 = wireR({ rho: c.rho, alpha: c.alpha, d: c.d, L: 0.3 }, 20); const w60 = wireR({ rho: c.rho, alpha: c.alpha, d: c.d, L: 0.3 }, 60);
  near(w60 / w20, 1 + 0.0039 * 40, 1e-9, 'copper gains 0.39 % a kelvin'); assert.ok(wireR({ rho: m.rho, alpha: m.alpha, d: m.d, L }, 60) / wire < 1.001, 'manganin hardly any');
  fresh(); const r0 = get().truth().shuntNow; near(r0, shuntR(SW, { which: 'm122', L: 0.0005, T: 25 }), 1e-4, 'a board with the sliding clamp at 0 is the two clamps and the strip, and a half-millimetre');
  const draws = Array.from({ length: 300 }, () => { get().setShuntCm(10); return get().p.sw.L; }); const mean = draws.reduce((a, x) => a + x, 0) / draws.length; const sd = Math.sqrt(draws.reduce((a, x) => a + (x - mean) ** 2, 0) / draws.length);
  near(mean, 0.1, 0.0001, 'the clamp is set at the length it was put at'); assert.ok(sd > 0.00015 && sd < 0.0005, `and a few tenths of a millimetre off each time (${f(sd * 1000, 2)} mm)`);
  get().setShuntCm(99); assert.equal(get().p.sw.cm, 50, 'the board is 50 cm long'); get().setShuntCm(-3); assert.equal(get().p.sw.cm, 0);
  ok.push(`the shunt board is ρ L / A + two clamps + a strip; the spool's label is ${f((m.perM / (wire / L) - 1) * 100, 1)} % off the wire; copper gains 0.39 % a kelvin and manganin nothing; the sliding clamp lands within ${f(sd * 1000, 2)} mm of where it is put, on a 50 cm board`);
}

/* ── 3. The ammeter test circuit, against the circuit written out by hand ──────────────────────── */
{
  fresh(); R.rewire(R.AM_LEADS); assert.equal(convertedAs(get().leads), 'ammeter', 'the shunt board across the galvanometer is an ammeter');
  get().setShuntCm(8); get().setSlider(0.2); get().setK1(true); R.settle(12); tapAll(); R.settle(1);
  const g = GALVS[0]; const c = CELLS[0]; const T = get().truth(); const I = get().sol.src;
  const Sb = T.shuntNow + 2 * CFG.leadR; const par = (g.Rg * Sb) / (g.Rg + Sb);
  const Rtot = c.r + part('k1').contact + 6 * CFG.leadR + part('pr').R + 10 * 0.2 + part('rh').contact + part('sa').ranges[0].r + par;
  rel(I, c.e / Rtot, 5e-4, 'the current is E over the sum of what is in the loop (the cell, the key, six leads, 2 Ω, the rheostat and its slider, the standard ammeter, G and the shunt in parallel)');
  near(Math.abs(get().sol.cur['sa:R']), I, 1e-9, 'the standard ammeter carries all of it');
  near(get().p.g.target, g.gain * ((I * Sb) / (Sb + g.Rg)) / g.perDiv + g.zero, 0.004, 'the coil takes S / (S + G) of it');
  near(get().p.sa.target, get().p.sa.gain * (I / 1) * 50 + get().p.sa.zero, 0.01, 'and the standard ammeter shows it on its fifty divisions, with its own scale and rest');
  /* the shunt for exactly the current the sheet asks for, with the true Ig, and what the extras (two clamps, a strip, two leads) make of it */
  const Sneed = T.shuntNeed(1); near(T.shuntWire + T.branchExtra - Sneed, T.shuntWire + 2 * 0.004 + 0.002 + 2 * CFG.leadR - Sneed, 1e-12);
  rel((T.branchExtra) / Sneed, 0.34, 0.1, 'the clamps, the strip and the two heavy leads are a third of the shunt that the 1 A range needs');
  ok.push(`the ammeter circuit: I = E / (r + K1 + 6 leads + 2 Ω + rheostat + slider + 0.1 Ω + G ∥ S) = ${f(I * 1e3, 1)} mA to 0.05 %; the standard ammeter carries all of it and the coil S / (S + G); the board's extras (${f(T.branchExtra * 1e3, 0)} mΩ) are ${f((T.branchExtra / Sneed) * 100, 0)} % of the 1 A shunt`);
}

/* ── 4. The voltmeter test circuit ───────────────────────────────────────────────────────────── */
{
  fresh(); get().setMode('voltmeter'); R.rewire(R.VM_LEADS); assert.equal(convertedAs(get().leads), 'voltmeter', 'the box in series with the galvanometer is a voltmeter');
  R.setBox(3786); get().setSlider(0.4); get().setK1(true); R.settle(12); tapAll(); R.settle(1);
  const g = GALVS[0]; const T = get().truth(); const Vsv = Math.abs(get().sol.cur['sv:R']) * 3000; const Rbox = T.boxNow;
  const Ig = Vsv / (Rbox + g.Rg + 2 * CFG.leadR); const th = g.gain * Ig / g.perDiv + g.zero;
  near(get().p.g.target, th, 0.01, 'the coil takes V / (R + G): the box and the galvanometer are across the same two points as the standard voltmeter');
  near(Vsv, 2.06 * 0.6, 0.06, 'the slider at 40 % from A gives about 60 % of the cell');
  near(get().p.sv.target, get().p.sv.gain * (Vsv / 3) * 30 + get().p.sv.zero, 0.01, 'and the standard voltmeter shows that on its thirty divisions');
  ok.push(`the voltmeter circuit: the potential divider gives ${f(Vsv, 3)} V; the coil takes V / (R + G) = ${f(Ig * 1e6, 1)} µA (${f(th, 2)} div); the standard voltmeter shows the same V with its own scale and rest`);
}

/* ── 5. A careful student: the textbook shunt reads high, trimmed it agrees ───────────────────── */
{
  const a = R.careful({ mode: 'ammeter', target: 1 }); const s1 = a.a1.best.slope; const s2 = a.a2.best.slope;
  assert.ok(s1 > 1.2 && s1 < 1.45, `the shunt cut to the sheet's length reads ${f((s1 - 1) * 100, 0)} % high against the standard ammeter (the clamps and leads are in it)`);
  assert.ok(a.a1.flags.some((x) => /high/.test(x) && /Shorten/.test(x)), 'and the notebook says high, and which way to go');
  near(s2, 1, 0.03, 'the wire shortened by what the comparison showed agrees to 3 %'); assert.ok(a.a2.best.maxDevPct < 3, `the worst point is ${f(a.a2.best.maxDevPct, 1)} % of the range`);
  assert.ok(a.a2.groups.length === 2 && a.a2.best.span > 0.6, 'two set-ups are kept apart in the notebook, and the points reach up the range');
  const b = R.careful({ mode: 'ammeter', target: 0.5 }); assert.ok(b.a1.best.slope > 1.08 && b.a1.best.slope < b.a1.best.slope + 1 && b.a1.best.slope < s1, 'the 0.5 A shunt is a bigger piece of wire, so the extras matter less'); near(b.a2.best.slope, 1, 0.03, 'and it too agrees once trimmed');
  const v = R.careful({ mode: 'voltmeter', target: 3 }); near(v.a1.best.slope, 1, 0.06, 'the voltmeter made to the sheet reads within a few per cent: the resistance is thousands of ohms, the extras are nothing'); near(v.a2.best.slope, 1, 0.03, 'and after one adjustment to 3 %');
  const w = R.careful({ mode: 'voltmeter', target: 2 }); near(w.a2.best.slope, 1, 0.03, 'a 2 V range also');
  const c = R.careful({ mode: 'ammeter', target: 1, spool: 'm091' }); near(c.a2.best.slope, 1, 0.03, 'the thinner manganin does too (a longer wire, the same shunt)');
  ok.push(`a careful student: the 1 A shunt cut to the sheet reads ${f((s1 - 1) * 100, 0)} % high (0.5 A: ${f((b.a1.best.slope - 1) * 100, 0)} %), trimmed ${f((s2 - 1) * 100, 1)} %; the 3 V voltmeter made to the sheet is ${f((v.a1.best.slope - 1) * 100, 1)} % and after one turn of the box ${f((v.a2.best.slope - 1) * 100, 1)} %; 2 V and 0.91 mm manganin agree too`);
}

/* ── 6. Each galvanometer on the shelf, and the numbers that carry through ──────────────────────── */
{
  for (const gal of [1, 2]) {
    const a = R.careful({ gal, mode: 'ammeter' }); near(a.a2.best.slope, 1, 0.04, `galvanometer ${gal + 1} as an ammeter, trimmed`);
    const v = R.careful({ gal, mode: 'voltmeter' }); near(v.a2.best.slope, 1, 0.04, `galvanometer ${gal + 1} as a voltmeter, trimmed`);
    assert.equal(get().p.g.Rg, GALVS[gal].Rg, 'it is the one on the bench');
  }
  /* k, as the student has it, carries straight through: 20 % too large a figure of merit is a 20 % error in what the meter reads */
  const k0 = R.careful({ mode: 'voltmeter', trim: false }); const kk = R.careful({ mode: 'voltmeter', trim: false, k: get().kIn * 1.2 });
  rel(kk.a1.best.slope / k0.a1.best.slope, 1.2, 0.02, 'a k that is 20 % too large gives a series resistance 20 % too small, and a voltmeter that reads 20 % high');
  assert.ok(kk.a1.flags.some((x) => /reads/.test(x) && /high/.test(x)), 'and the notebook says so');
  /* G matters for an ammeter shunt (S is proportional to it) and hardly for the voltmeter (G is a few per cent of R) */
  const g0 = R.careful({ mode: 'ammeter', trim: false }); const gg = R.careful({ mode: 'ammeter', trim: false, G: get().gIn * 1.2 });
  assert.ok(gg.a1.best.slope / g0.a1.best.slope > 1.1, 'a G that is 20 % too large makes the shunt 20 % too large, and the ammeter reads high by that much more');
  ok.push('galvanometers 2 and 3 convert, trimmed, to 4 %; a k 20 % too big carries straight through to a voltmeter that reads 20 % high and is said so, and a G 20 % too big to the shunt');
}

/* ── 7. The mistakes ───────────────────────────────────────────────────────────────────────────── */
{
  /* no shunt: the galvanometer in the ammeter circuit alone, half an ampere through the coil */
  fresh(); R.rewire(R.AM_LEADS.filter(([a]) => !a.startsWith('sw.'))); R.rest(); get().setSlider(0.4); get().setK1(true); R.settle(4);
  assert.equal(get().p.g.burnt, true, 'no shunt across the galvanometer: half an ampere burns the coil'); assert.equal(get().power, 'tripped'); assert.ok(get().incidents.some((i) => i.trip), 'and it is a recorded incident');
  assert.ok(/burnt/i.test(`${get().message?.title ?? ''} ${get().message?.detail ?? ''}`) || get().incidents.some((i) => /burn/i.test(i.text)), 'which says what happened');
  get().readPair(); const row = get().rows.at(-1); assert.ok(!row.ok && /burnt/.test(row.note), 'a reading of a burnt galvanometer is flagged and not used');
  get().reset(); assert.equal(get().p.g.burnt, false, 'a fresh bench has a new galvanometer'); assert.equal(get().power, 'dead');
  /* no resistance in series with a voltmeter's galvanometer */
  fresh(); get().setMode('voltmeter'); R.rewire(R.VM_LEADS); R.setBox(0); get().setSlider(0.3); get().setK1(true); R.settle(4);
  assert.equal(get().p.g.burnt, true, 'a box left at zero: 1.4 V across the coil alone burns it');
  /* the wrong wiring for the mode */
  fresh(); R.rewire(R.VM_LEADS); get().setSlider(0.5); R.setBox(3800); get().setK1(true); R.look('ammeter'); get().readPair(); const wrong = get().rows.at(-1);
  assert.ok(!wrong.ok && /wired as a voltmeter, not an ammeter/.test(wrong.note), 'a voltmeter circuit read as an ammeter is flagged'); get().setK1(false);
  /* the plug out, nothing flowing */
  fresh(); R.rewire(R.AM_LEADS); get().readPair(); assert.ok(!get().rows.at(-1).ok && /key K1 out/.test(get().rows.at(-1).note), 'a pair read with the plug out is not a reading');
  /* an overrun standard ammeter: 4 V into a 1 A meter with the rheostat out */
  fresh(); get().setCell(2); R.rewire(R.AM_LEADS); get().setShuntCm(8); get().setSlider(0); get().setK1(true); R.settle(8);
  const row2 = (() => { get().readPair(); return get().rows.at(-1); })();
  assert.ok(!row2.ok && /far stop|its zero/.test(row2.note), 'a 4 V cell with the rheostat out takes the standard ammeter against its stop, and the pair is not used'); get().setK1(false);
  ok.push('each mistake lands where it should: no shunt (or no resistance in series) burns the coil and trips the bench, the pair read from a burnt coil, with the plug out, with the wrong circuit for the mode, or with a standard meter on its stop is flagged and kept out of the numbers; a fresh bench has a new coil');
}

/* ── 8. The rests, the notebook, what it will not use ────────────────────────────────────────── */
{
  fresh(); get().setMode('voltmeter'); R.rewire(R.VM_LEADS); R.setBox(3786); R.compare('voltmeter', 1.8, [0.5, 1]);
  const a = get().analysis; assert.ok(a.flags.some((x) => /rest of the galvanometer needle was not noted/.test(x)) && a.flags.some((x) => /zero of the standard voltmeter was not noted/.test(x)), 'no rest noted: both are flagged');
  get().setK1(false); R.settle(3); get().readZeros(); const z = get().zeroRows.at(-1); assert.ok(!z.current, 'the rest was read with the plug out');
  get().setK1(true); R.settle(2); get().readZeros(); assert.ok(get().analysis.flags.some((x) => /with current flowing/.test(x)), 'a “zero” read with current flowing is flagged');
  /* a notebook for another range is not mixed in */
  get().setTarget(2); assert.ok(get().analysis.flags.some((x) => /for another/.test(x)), 'rows for another range are not used for this one, and the notebook says how many');
  assert.equal(get().analysis.groups.length, 0);
  get().setTarget(3); assert.equal(get().analysis.groups.length >= 1, true, 'and they come back with their range');
  /* fewer than three points, and not up the range */
  fresh(); get().setMode('voltmeter'); R.rewire(R.VM_LEADS); R.rest(); R.setBox(3786); R.compare('voltmeter', 1.0, [0.5, 1]);
  assert.ok(get().analysis.flags.some((x) => /Fewer than three/.test(x)), 'two points are too few, and it says so'); assert.ok(get().analysis.flags.some((x) => /only went up to/.test(x)) || get().analysis.best.rows.length < 3, 'or the points do not go up the range');
  /* the true values only when asked */
  get().reveal(); assert.equal(get().revealed, true); const t = get().truth(); near(t.G, 60, 1e-9, 'the truth is the galvanometer on the bench'); near(t.seriesNeed(3), 3 / t.Ig - t.G, 1e-9, 'and what it really needed');
  get().clearRows(); assert.equal(get().revealed, false, 'a cleared notebook keeps nothing of the truth'); get().reveal(); assert.equal(get().revealed, false, 'asking with no reading shows nothing');
  const run = () => { R.careful({ mode: 'ammeter' }); return JSON.stringify(get().rows.map((r) => [r.setup, r.g, r.std])); };
  assert.equal(run(), run(), 'the same actions give the same notebook');
  get().reset(); assert.equal(get().galv, 0); assert.equal(get().mode, 'ammeter', 'a fresh bench is an ammeter bench on the first galvanometer'); assert.equal(get().p.sw.cm, 0);
  ok.push('with no rests noted the notebook says so for each meter, and a “zero” read with current is refused; rows for another range are kept apart and come back with their range; two points are too few; the true values come only when asked after a reading, and a fresh bench is deterministic and starts as an ammeter');
}

/* ── 9. A copper shunt warms ─────────────────────────────────────────────────────────────────── */
{
  fresh(); R.rewire(R.AM_LEADS); get().setSpool('c046'); get().setShuntCm(32); get().setSlider(0.02); const cold = get().truth().shuntNow; get().setK1(true); R.settle(240);
  const hot = get().truth(); assert.ok(hot.T - 25 > 2, `the copper wire warms (${f(hot.T - 25, 1)} K) at ${f(get().sol.src, 2)} A`); assert.ok(hot.shuntNow / cold > 1.004, `and its resistance rises ${f((hot.shuntNow / cold - 1) * 100, 2)} %`);
  get().setK1(false); get().setSpool('m122'); get().setShuntCm(8); get().setSlider(0.02); const coldM = get().truth().shuntNow; get().setK1(true); R.settle(240); const hotM = get().truth();
  assert.ok(hotM.shuntNow / coldM - 1 < 0.0003 && hotM.T > 25, `the manganin warms too (${f(hotM.T - 25, 1)} K, a short thick wire) but its resistance does not change (${f((hotM.shuntNow / coldM - 1) * 100, 3)} %)`);
  const before = get().p.sw.which; get().setK1(true); get().setSpool('c046'); assert.equal(get().p.sw.which, before, 'the wire is changed only with the plug out');
  ok.push(`copper wire at ${f(get().sol.src, 2)} A warms ${f(hot.T - 25, 1)} K and its shunt rises ${f((hot.shuntNow / cold - 1) * 100, 1)} %; manganin's does not; the wire changes only with the plug out`);
}

/* ── 10. The shelf: the galvanometer and the numbers it brings ───────────────────────────────── */
{
  fresh(); get().setGalvo(1); assert.equal(get().galv, 1); near(get().gIn, 117.9, 1e-9, 'the G on the slider starts at what a careful half-deflection run gives for it'); near(get().kIn, 19.4, 1e-9);
  get().setG(1000); assert.equal(get().gIn, 300, 'G is kept within what the slider can hold'); get().setK(0); assert.equal(get().kIn, 5);
  get().setK1(true); get().setGalvo(2); assert.equal(get().galv, 1, 'the galvanometer changes only with the plug out');
  get().setK1(false); get().setMode('voltmeter'); assert.equal(get().target, 3); get().setTarget(0.5); assert.equal(get().target, 3, 'a range that is not on the list is not taken'); get().setTarget(2); assert.equal(get().target, 2);
  get().setMode('ammeter'); assert.equal(get().target, 1, 'turning to the other meter takes its top range');
  ok.push('the shelf: each galvanometer brings its own G and k; G and k stay on their sliders; the galvanometer and the wire change only with the plug out; a range that is not on the list is not taken');
}

console.log('XII-PHY-A05 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
