/**
 * verify.mjs — XII-PHY-A02, the metre bridge.
 *
 * The bridge's physics is the kit's (shared/circuit/verify.mjs holds the null to 100R/(R+S), its independence of e.m.f. and galvanometer, the end resistances and the
 * interchange to closed forms). Here a student robot works the bench the way the sheet says — wires it, notes the needle's rest, takes the box to about S, finds the null with the
 * protective resistance in and then out, records it, interchanges, reads D and L — and is held to the wire's resistance and resistivity. Then each mistake the sheet lists is made
 * on purpose and must change the numbers, or the bench, as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { WIRES, L_TRUE } from '../../../../shared/circuit/wireKit.js';
import { wireR } from '../../../../shared/circuit/parts.js';
import { analyse } from './engine/metrebridge.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const nb = () => ({ rows: get().rows, zeroRows: get().zeroRows, gaugeRows: get().gaugeRows, lengthRows: get().lengthRows });
const RS = { constantan: [4, 5, 6, 7, 8], manganin: [5, 6, 7, 8, 9], nichrome: [7, 8, 9, 10, 11] };
const S20 = (id) => wireR(WIRES[id], 20);
const LEADS = 0.04;                                              // two leads in a gap

/* ── 1. A careful student finds each wire's resistance and resistivity ────────────────────────── */
{
  const out = [];
  for (const id of ['constantan', 'manganin', 'nichrome']) {
    const a = R.careful({ wire: id, Rs: RS[id] });
    rel(a.S, S20(id) + LEADS, 0.02, `${id}: S from the notebook (the wire plus the two leads that join it)`);
    rel(a.rho, WIRES[id].rho, 0.06, `${id}: ρ from the notebook`);
    assert.equal(a.byInterchange, true, `${id}: both arrangements were used`);
    assert.ok(a.used === 10 && get().rows.every((r) => r.ok), `${id}: ten balances, all of them good`);
    assert.equal(a.flags.length, 0, `${id}: a careful notebook has nothing flagged (${a.flags.join(' | ')})`);
    near(a.L, L_TRUE * 1000, 1.2, `${id}: L`);
    out.push(`${id} S ${a.S.toFixed(2)} Ω (${(((a.S - S20(id)) / S20(id)) * 100).toFixed(1)} % from the wire alone), ρ ${(a.rho * 1e7).toFixed(2)} vs ${(WIRES[id].rho * 1e7).toFixed(2)} × 10⁻⁷`);
  }
  ok.push(`a careful student, working the sheet through the same store the interface drives (rest of the needle, box to about S, protective resistance in then out, interchange, D at four places and two turns, L from the board), gets S to 2 % and ρ to 6 % for every wire — ${out.join('; ')}`);
}

/* ── 2. Interchange, end resistances, the line R against l/(100 − l) ───────────────────────────── */
{
  const a = R.careful({ wire: 'constantan', Rs: RS.constantan });
  const SL = a.SL; const SR = a.SR;
  assert.ok(Math.abs(SL - SR) / a.S > 0.003 && Math.abs(SL - SR) / a.S < 0.04, `the two arrangements differ by the end resistances (${SL.toFixed(3)} against ${SR.toFixed(3)} Ω)`);
  const one = R.careful({ wire: 'constantan', Rs: RS.constantan, interchange: false });
  assert.equal(one.byInterchange, false); assert.ok(one.flags.some((f) => /interchange/i.test(f)), 'without the interchange the notebook says the end corrections are still in S');
  near(one.S, SL, 1e-9, 'one arrangement: S is that arrangement’s mean');
  /* the line of R against l/(100 − l) for the box in the left gap has slope S and a (small, negative) intercept: the leads and plugs add to the box */
  assert.ok(Number.isFinite(a.slope) && Math.abs(a.slope / SL - 1) < 0.04, `the slope of R against l/(100 − l) is S (${a.slope.toFixed(2)} against ${SL.toFixed(2)})`);
  assert.ok(Math.abs(a.intercept) < 0.35, `its intercept is only a few tenths of an ohm at most: the leads and the box’s plugs add to R, the end resistances move l (${a.intercept.toFixed(3)} Ω)`);
  ok.push(`interchanging box and wire moves S by ${(((SL - SR) / 2 / a.S) * 100).toFixed(1)} % either way (the end resistances); one arrangement alone leaves them in and the notebook says so; R against l/(100 − l) is a line of slope ${a.slope.toFixed(2)} Ω with intercept ${a.intercept.toFixed(2)} Ω (leads, plugs and end resistances together)`);
}

/* ── 3. The protective resistance: sensitivity, and a false null ─────────────────────────────────── */
{
  R.fresh(); R.wireUp(); R.setBox(6); get().setSupply(2); get().setKey(true); get().pressJockey(true); R.rest();
  get().setKey(true);
  const band = (prot) => { get().setProt(prot); const xs = []; for (let x = 30; x <= 70; x += 0.1) { get().pressJockey(false); get().setJockey(x); get().pressJockey(true); const q = get().sol.cur['g:R'] / 100e-6; if (Math.abs(q) < 1) xs.push(x); } return xs.at(-1) - xs[0]; };
  const wIn = band(true); const wOut = band(false);
  assert.ok(wIn > 5 && wOut < 1.2 && wIn > 6 * wOut, `a needle within a division of rest spans ${wIn.toFixed(1)} cm with the protective resistance in and ${wOut.toFixed(1)} cm with it out`);
  /* a row taken at a false null (protective resistance in) is flagged, and so is the notebook */
  get().pressJockey(false); get().setJockey(52.5); get().pressJockey(true); get().setProt(true); get().advance(4); get().readBalance();
  const row = get().rows.at(-1); assert.ok(row.ok && row.prot && /protective/.test(row.note), 'recorded with the protective resistance in, the row says so');
  assert.ok(get().analysis.flags.some((f) => /protective resistance in/.test(f)), 'and the notebook says the null is only good to a centimetre or two');
  assert.ok(Math.abs(row.l - 50.1) > 1.5, `(and it was ${(row.l - 50.1).toFixed(1)} cm from the true null)`);
  ok.push(`the protective resistance: with it in the needle stays within a division of its rest over ${wIn.toFixed(1)} cm of wire, out over ${wOut.toFixed(1)} cm; a row taken that way is at a false null (${(row.l - 50.1).toFixed(1)} cm out), carries the note, and the notebook flags it`);
}

/* ── 4. A null method: the cell does not matter — but heat does ────────────────────────────────────── */
{
  R.fresh(); R.wireUp(); R.setBox(6); get().setProt(false); get().setKey(true); get().setSupply(2);
  const nullx = () => { let lo = 5; let hi = 95; for (let i = 0; i < 40; i += 1) { const m = (lo + hi) / 2; get().pressJockey(false); get().setJockey(m); get().pressJockey(true); if (get().sol.cur['g:R'] > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
  const x2 = nullx(); get().setSupply(4); const x4 = nullx(); get().setSupply(6); const x6 = nullx();
  near(x4, x2, 0.01, 'the null at 4 V is the null at 2 V'); near(x6, x2, 0.01, 'and at 6 V (nothing has had time to warm)');
  /* now let it run at 6 V, nichrome: the bridge wire and the coil warm, and S is a hot resistor */
  R.fresh(); R.wireUp(); get().setWire('nichrome'); R.setBox(9); get().setProt(false); get().setSupply(2); get().setKey(true); get().pressJockey(true);
  const cold = (() => { let lo = 5; let hi = 95; for (let i = 0; i < 40; i += 1) { const m = (lo + hi) / 2; get().pressJockey(false); get().setJockey(m); get().pressJockey(true); if (get().sol.cur['g:R'] > 0) hi = m; else lo = m; } return (lo + hi) / 2; })();
  get().setSupply(6); get().advance(90);
  const Tw = get().p.w.T; const Tb = get().p.br.T;
  const hot = (() => { let lo = 5; let hi = 95; for (let i = 0; i < 40; i += 1) { const m = (lo + hi) / 2; get().pressJockey(false); get().setJockey(m); get().pressJockey(true); if (get().sol.cur['g:R'] > 0) hi = m; else lo = m; } return (lo + hi) / 2; })();
  assert.ok(Tw > 45 && Tb > 150, `after 90 s at 6 V the coil is at ${Tw.toFixed(0)} °C and the bridge wire at ${Tb.toFixed(0)} °C`);
  assert.ok(hot < cold - 0.08 && hot > cold - 0.6, `a hot nichrome wire is a larger resistance (α = 1.7 × 10⁻⁴ per K), so the null moves toward the box: ${cold.toFixed(2)} → ${hot.toFixed(2)} cm`);
  get().readBalance(); assert.ok(/hot/.test(get().rows.at(-1).note), 'and the row says the bridge wire was hot'); assert.ok(get().analysis.flags.some((f) => /hot/.test(f)), 'which the notebook flags');
  ok.push(`the cell is irrelevant to the null (50.17 cm at 2 V, 4 V and 6 V) but heat is not: 90 s at 6 V takes the nichrome to ${Tw.toFixed(0)} °C and the bridge wire to ${Tb.toFixed(0)} °C, S rises and the null moves ${(cold - hot).toFixed(1)} cm; the row and the notebook say the wire was hot`);
}

/* ── 5. Mistakes: dragging, a burnt coil, both in one gap, a dead key ───────────────────────────────── */
{
  R.fresh(); R.wireUp(); R.setBox(6); get().setProt(false); get().setKey(true); get().setSupply(2); get().pressJockey(true);
  get().setJockey(20); get().setJockey(80); get().setJockey(30);
  assert.ok(get().p.br.scars.length >= 1 && get().message.key === 'scraped', 'dragging the pressed jockey scrapes the wire and says so');
  get().readBalance(); assert.ok(/scraped/.test(get().rows.at(-1).note) && get().analysis.flags.some((f) => /scraped/.test(f)), 'the row and the notebook say the wire was scraped');
  const before = get().truth().scars;
  get().pressJockey(false); get().setJockey(50); get().pressJockey(true); assert.equal(get().truth().scars, before, 'lifting the jockey before moving it scrapes nothing');

  /* the sensitive galvanometer at the end of the wire with nothing to protect it burns, and the bench trips */
  R.fresh(); R.wireUp(); R.setBox(0); get().setProt(false); get().setSupply(6); get().setKey(true); get().pressJockey(false); get().setJockey(97); get().pressJockey(true); get().advance(3);
  assert.equal(get().power, 'tripped', `a 6 V bridge with the box nearly short, the protective resistance out and the jockey at the far end: the galvanometer burns (${get().message?.key})`);
  assert.ok(get().p.g.burnt, 'the coil is burnt'); get().setKey(false); get().replace(); assert.equal(get().power, 'dead', 'replacing it (plug out) lets the bench start again');
  R.fresh(); R.wireUp(); R.setBox(0); get().setProt(true); get().setSupply(6); get().setKey(true); get().pressJockey(false); get().setJockey(97); get().pressJockey(true); get().advance(3);
  assert.ok(!get().p.g.burnt && get().power !== 'tripped', 'with the protective resistance in the same abuse is survived');

  /* the box and the wire in the same gap: not a bridge */
  R.fresh(); R.wireUp([...R.CELL, ...R.BOX_LEFT, ['w.A', 'br.L2'], ['w.B', 'br.M1'], ...R.GALVO]); R.setBox(6); get().setKey(true); get().setProt(false); get().pressJockey(true); get().advance(3); get().readBalance();
  const bad = get().rows.at(-1); assert.ok(!bad.ok && /same gap/.test(bad.note) && bad.S === null, 'with both in one gap the row is not a balance, and says why');
  /* a dead key: nothing happens at any place, the row says so */
  R.fresh(); R.wireUp(); R.setBox(6); get().setKey(false); get().pressJockey(true); get().setJockey(30); get().advance(3); get().readBalance();
  assert.ok(!get().rows.at(-1).ok && /plug out/.test(get().rows.at(-1).note), 'with the plug out nothing flows and the row says so');
  /* a box that is overloaded warns */
  R.fresh(); R.wireUp(); R.setBox(1); get().setSupply(6); get().setKey(true); get().pressJockey(true); get().advance(2);
  assert.ok(get().incidents.some((i) => /overload-box|overload-br/.test(i.key)), `a 1 Ω box on 6 V is overloaded (${get().incidents.map((i) => i.key).join(', ')})`);
  ok.push('mistakes: dragging the pressed jockey scrapes the wire (the row and the notebook say so; lifting first scrapes nothing); a sensitive galvanometer at the end of the wire on 6 V burns and the bench trips, with the protective resistance in it survives; box and wire in one gap, a dead key and an overloaded box are each told');
}

/* ── 6. The eye, the scale and the notebook ───────────────────────────────────────────────────────── */
{
  R.fresh(); R.wireUp(); R.setBox(6); get().setKey(true); get().setProt(false); get().pressJockey(true); get().setJockey(50); get().advance(4);
  const lc = []; for (const eye of ['left', 'centre', 'right']) { get().setEye(eye); const ls = []; for (let i = 0; i < 12; i += 1) { get().readBalance(); ls.push(get().rows.at(-1).l); } lc.push(ls.reduce((a, b) => a + b, 0) / ls.length); }
  near(lc[2] - lc[0], 0.1, 0.04, `an eye to the right and to the left read the index ±0.05 cm apart (${lc.map((x) => x.toFixed(2)).join(', ')})`);
  get().setEye('centre'); near(lc[1], 50.1, 0.05, 'straight on, the index is read to a few hundredths of a centimetre (and the scale itself is 0.1 cm high)');
  R.fresh(); R.wireUp(); R.setBox(6); get().reveal(); assert.equal(get().revealed, false, 'the true values are not given before there are readings'); assert.equal(get().message.key, 'nothing-yet');
  get().setKey(true); get().pressJockey(true); get().setJockey(50); get().advance(3); get().readBalance(); get().reveal(); assert.equal(get().revealed, true, 'asked for after a reading');
  const a = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.R, r.l, r.g])); })(); const zero = get().p.g.zero; const rows = get().rows.length; get().reset();
  assert.equal(get().rows.length, rows, 'a fresh bench keeps the notebook'); assert.equal(get().leads.length, 0, 'and loses the leads'); near(get().p.g.zero, zero, 1e-12, 'with the same galvanometer');
  const b = (() => { R.careful(); return JSON.stringify(get().rows.map((r) => [r.R, r.l, r.g])); })(); assert.equal(a, b, 'the same actions give the same notebook');
  /* the notebook alone is what the analysis comes from */
  const an = analyse(nb(), get().p.w.which); near(an.S, get().analysis.S, 1e-12, 'analysis is a function of the notebook');
  ok.push('the eye and the notebook: an eye to either side reads the jockey’s index ±0.05 cm apart, straight on to a few hundredths of a centimetre; the true values are asked for only after readings; a fresh bench keeps the notebook and the same galvanometer; the same actions give the same notebook');
}

console.log('XII-PHY-A02 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
