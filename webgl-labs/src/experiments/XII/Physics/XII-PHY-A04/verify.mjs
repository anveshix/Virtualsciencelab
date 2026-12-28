/**
 * verify.mjs — XII-PHY-A04, the resistance of a galvanometer by half-deflection, and its figure of merit.
 *
 * The circuit is the kit's (shared/circuit/verify.mjs holds the solver, the parts and the needle to closed forms); here the deflection with and without the shunt is held to the
 * resistances of the circuit written out by hand, the formula of the sheet to the exact one, a student robot — wiring, noting the rest, choosing R for 22 divisions, halving the
 * shunted deflection at three R, on each galvanometer and cell — to the true G and k, and then each mistake is made on purpose and must change the numbers, or the notebook, as it should.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { analyseHalf } from '../../../../shared/galv/galvKit.js';
import { GALVS, CELLS, RB, SB } from '../../../../shared/galv/galvKit.js';
import { decR, decMarked, LEAD_R } from '../../../../shared/circuit/parts.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got / want - 1) <= tol, `${label}: got ${got}, wanted ${want} within ${tol * 100} %`);
const f = (x, d = 2) => x.toFixed(d);
const fresh = () => { get().reset(); get().clearRows(); get().setSpeed(1); };
const settle = (sec = 10) => { R.settle(sec); get().tapMeter('g'); };

/* ── 1. The two deflections, against the circuit written out by hand ───────────────────────────── */
{
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]);
  const c = CELLS[0]; const g = GALVS[0];
  R.setBox('rb', 3000); R.setBox('sb', 60); get().setK1(true); settle();
  const Rser = decR(RB, get().p.rb.digits) + c.r + 4 * LEAD_R + 0.02;
  const th0 = g.gain * (c.e / (Rser + g.Rg)) / g.perDiv + g.zero;
  near(get().p.g.target, th0, 0.004, 'the deflection with no shunt: E / (R + G + the little in the cell, the key and the leads), over the current per division, with the scale and the rest');
  get().setK2(true); settle();
  const Rsh = decR(SB, get().p.sb.digits) + 3 * LEAD_R + 0.02; const par = (g.Rg * Rsh) / (g.Rg + Rsh);
  const Ig = (c.e / (Rser + par)) * (Rsh / (Rsh + g.Rg)); const ths = g.gain * Ig / g.perDiv + g.zero;
  const devS = Math.abs(get().p.g.target - ths); near(get().p.g.target, ths, 0.004, 'with the shunt across: the current divides, G : S, between the coil and the shunt');
  const marked = decMarked(RB, get().p.rb.digits); assert.equal(marked, 3000, 'the dials say 3000 Ω');
  assert.ok(Math.abs(decR(RB, get().p.rb.digits) / 3000 - 1) < 0.01 && decR(RB, get().p.rb.digits) !== 3000, 'and the box is not exactly what it says: its coils are a few tenths of a per cent off, its dials add a few milliohms');
  /* the shunt for exactly a half, from the formula S = G R / (R + G) with the circuit's own R */
  const S = (g.Rg * Rser) / (Rser + g.Rg); R.setBox('sb', Math.round(S * 10) / 10); settle();
  const rho = (get().p.g.target - g.zero) / (th0 - g.zero); near(rho, 0.5, 0.004, `S = G R / (R + G) = ${f(S, 1)} Ω gives a half`);
  get().setK1(false);
  get().setDial('rb', 0, 0); get().stepDial('rb', 0, -1); assert.equal(get().p.rb.digits[0], 9, 'a dial turned back from 0 comes round to 9'); get().stepDial('rb', 0, 1); assert.equal(get().p.rb.digits[0], 0, 'and forward from 9 to 0');
  ok.push(`the deflection with and without the shunt is E / (R + G + 4 leads + K1 + the cell) and the current divided G : S — to ${f(devS, 4)} div — and S = G R / (R + G) = ${f(S, 1)} Ω gives a half; dials come round 9 → 0`);
}

/* ── 2. The sheet's formula against the exact one, on noise-free rows ──────────────────────────── */
{
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); const g = GALVS[0]; const c = CELLS[0];
  get().readZeros(); R.setBox('rb', 3000); get().setK1(true); settle(); const raw0 = get().p.g.target;
  const Rser = decR(RB, get().p.rb.digits) + c.r + 4 * LEAD_R + 0.02; const Sx = (g.Rg * Rser) / (Rser + g.Rg);
  const mk = (kind, Rm, S, raw, n) => ({ id: `${n}`, n, kind, what: kind, R: Rm, S, raw, gal: 0, cell: 0, g: 'x', t: 0, ok: true, note: '' });
  const rawFor = (rho) => g.zero + (raw0 - g.zero) * rho;
  const mkRows = (S, rho) => [mk('open', 3000, null, raw0, 1), mk('shunt', 3000, S, rawFor(rho), 2)];
  const ctx = { gal: 0, cell: 0, E: 2, bentAt: null }; const nb = (rows) => ({ rows, zeroRows: [{ id: 'z', gal: 0, div: g.zero, current: false, t: 0 }] });
  const a = analyseHalf(nb(mkRows(Math.round(Sx * 10) / 10, 0.5)), ctx);
  near(a.pairs[0].Ghalf, g.Rg, 0.2, `exactly a half at S = ${f(Sx, 1)} Ω: G = S R / (R − S) = ${f(a.pairs[0].Ghalf, 2)}`);
  near(a.pairs[0].Ghalf - a.pairs[0].Gcrude, a.pairs[0].S * a.pairs[0].S / (3000 - a.pairs[0].S), 1e-9, 'and it is S + S²/(R − S): G ≈ S is low by S/R');
  /* not a half: the exact formula follows the ratio; the sheet's does not, and says so */
  const b = analyseHalf(nb(mkRows(40, 0.4)), ctx); const p = b.pairs[0];
  near(p.Gexact, (40 * 3000 * 0.6) / (0.4 * 3000 + 0.4 * 40 - 40), 1e-9, 'the exact G for any ratio ρ: S R (1 − ρ) / (ρ R + ρ S − S)');
  assert.ok(!p.ok && !Number.isFinite(b.G) && b.flags.some((x) => /not a half/.test(x)), 'a pair at 40 % is listed, left out of G, and the notebook says S must be adjusted');
  /* the rest of the needle matters: leave it out, and a deflection of 22 divisions with a rest of 0.3 is read 1.4 % large */
  const c0 = analyseHalf({ rows: mkRows(Math.round(Sx * 10) / 10, 0.5), zeroRows: [] }, ctx);
  assert.ok(c0.flags.some((x) => /rest of the needle was not noted/.test(x)), 'no rest noted: the notebook says so');
  assert.ok(Math.abs(c0.pairs[0].rho - 0.5) > 0.004 && Math.abs(c0.pairs[0].rho - 0.5) < 0.03, 'and without it the ratio is not quite what it should be');
  get().setK1(false);
  ok.push(`the sheet's G = S R/(R − S) is exact at ρ = ½ (${f(a.pairs[0].Ghalf, 2)} against ${g.Rg}) and G ≈ S is low by S/R; the exact formula follows any ρ; a pair 10 % off half is left out and flagged; a rest not noted is flagged`);
}

/* ── 3. A careful student, on each galvanometer and cell ───────────────────────────────────────── */
{
  const lines = [];
  for (const [gal, cell, tolG, tolK] of [[0, 0, 0.04, 0.06], [1, 0, 0.04, 0.06], [2, 0, 0.06, 0.07], [0, 1, 0.04, 0.06], [0, 2, 0.04, 0.06]]) {
    const a = R.careful({ gal, cell }); const t = get().truth(); const tag = `galvanometer ${gal + 1}, ${CELLS[cell].nominal} V`;
    rel(a.G, t.G, tolG, `${tag}: G`);
    rel(a.k, (t.k * t.nominal) / t.E, tolK, `${tag}: k (the cell is taken as its label says)`);
    assert.ok(a.pairs.length === 3 && a.pairs.every((q) => q.ok), `${tag}: three pairs, each within three per cent of a half`);
    assert.ok(a.G > a.Gcrude && a.G / a.Gcrude - 1 > 0.004 && a.G / a.Gcrude - 1 < 0.06, `${tag}: G = S R/(R − S) is a little more than S (${f((a.G / a.Gcrude - 1) * 100, 1)} %)`);
    assert.ok(a.pairs.every((q) => q.th0 > 15 && q.th0 < 27), `${tag}: R was chosen for a deflection of 18 to 26 divisions`);
    near(a.zero, t.zero, 0.25, `${tag}: the rest noted is the needle's rest`);
    assert.equal(a.flags.length, 0, `${tag}: a careful notebook has nothing flagged (${a.flags.join(' | ')})`);
    near(a.Ig, a.k * 30, 1e-12, `${tag}: the current for full scale is thirty divisions of k`);
    lines.push(`g${gal + 1} ${CELLS[cell].nominal} V: G ${f(a.G, 1)} (${f(t.G, 0)}), k ${f(a.k * 1e6, 1)} µA/div (${f(t.k * 1e6, 1)})`);
  }
  const a = R.careful({}); assert.ok(a.series.length === 1 && a.series[0].points.length === 3 && a.series[0].line.length > 3, 'the graph has the three unshunted deflections and the curve that the notebook’s own G and k make');
  ok.push(`a careful student (rest noted, R chosen for 22 divisions, S halved at three R) finds G to a few per cent and k to the cell's label — ${lines.join('; ')} — and the plot is the notebook's own`);
}

/* ── 4. Mistakes, on purpose ───────────────────────────────────────────────────────────────────── */
{
  /* the galvanometer straight across the cell */
  fresh(); R.rewire([['cell.+', 'k1.1'], ['k1.2', 'g.+'], ['g.-', 'cell.-']]); get().setK1(true); R.settle(3);
  assert.ok(get().p.g.burnt && get().power === 'tripped' && get().incidents.some((i) => i.key === 'burnt-g'), 'a galvanometer across a cell burns out at once, and the bench is tripped');
  get().readReading(); const rb = get().rows.at(-1); assert.ok(!rb.ok && /burnt/.test(rb.note), `the row says so (“${rb.note}”) and is not used`);
  get().replace(); assert.ok(!get().p.g.burnt && get().power !== 'tripped', 'a new galvanometer is put in');

  /* R too small: the needle slams against its stop, and is bent */
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); R.rest(); const z0 = get().p.g.zero;
  R.setBox('rb', 800); get().setK1(true); R.settle(4); get().tapMeter('g');
  assert.ok(get().p.g.theta > 30 && get().readDial('g').stop === 'high', 'R = 800 Ω: the needle is against the far stop');
  get().readReading(); const rs = get().rows.at(-1); assert.ok(!rs.ok && /far stop/.test(rs.note), `a reading at the stop is not a reading (“${rs.note}”)`);
  assert.ok(get().incidents.some((i) => i.key === 'bent-g') && get().p.g.zero > z0 + 0.1, `and the needle is bent: its rest moved from ${f(z0)} to ${f(get().p.g.zero)} divisions`);
  R.setBox('rb', 3500); R.settle(4); get().setK1(false); R.settle(3);
  assert.ok(get().analysis.flags.some((x) => /slammed against its stop and bent/.test(x)), 'the notebook says that the rest must be noted again');
  get().readZeros(); near(get().analysis.zero, get().p.g.zero, 0.25, 'noted again, the rest is the new one'); assert.ok(!get().analysis.flags.some((x) => /slammed/.test(x)), 'and the flag goes');

  /* the galvanometer leads the wrong way round */
  fresh(); R.rewire([['cell.+', 'k1.1'], ['k1.2', 'rb.A'], ['rb.B', 'g.-'], ['g.+', 'cell.-']]); R.rest(); R.setBox('rb', 3500); get().setK1(true); R.settle(4);
  get().readReading(); const rr = get().rows.at(-1); assert.ok(!rr.ok && /zero stop/.test(rr.note) && get().p.g.theta < 0.5, `reversed on the galvanometer, the needle goes the wrong way and is held at its zero stop (“${rr.note}”)`);

  /* a reading taken before the needle has stopped */
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); R.rest(); R.setBox('rb', 3500); get().setK1(true); R.settle(0.4); get().readReading();
  const rm = get().rows.at(-1); assert.ok(!rm.ok && /still moving/.test(rm.note), `a reading taken a moment after the plug went in is of a moving needle (“${rm.note}”)`);
  /* K1 out */
  get().setK1(false); R.settle(3); get().readReading(); const rk = get().rows.at(-1); assert.ok(!rk.ok && rk.kind === 'none' && /K1 out/.test(rk.note), 'with K1 out a row is not a reading');

  /* the shunt on the wrong post: across the cell, not the galvanometer */
  fresh(); R.rewire([...R.LOOP, ['sb.A', 'k2.1'], ['k2.2', 'cell.+'], ['sb.B', 'cell.-']]); R.rest(); R.setBox('rb', 3500); R.setBox('sb', 58); get().setK1(true); get().setK2(true); R.look();
  get().readReading(); const rw = get().rows.at(-1); assert.ok(!rw.ok && /shunt is not across the galvanometer/.test(rw.note), `K2 in, but the shunt across the cell: “${rw.note}”`);
  assert.ok(Math.abs(get().readDial('g').div - (get().p.g.target)) < 0.5, 'and the needle does not move, whatever S is');
  /* no resistance in the loop: a row is not a reading */
  get().setK1(false); R.rewire([...R.LOOP, ...R.SHUNT]);

  /* the half not found */
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); R.rest(); R.setBox('rb', 3500); const o = R.open(); R.setBox('sb', 40); get().setK2(true); R.look(); get().readReading();
  assert.ok(get().analysis.pairs.length === 1 && !get().analysis.pairs[0].ok && !Number.isFinite(get().analysis.G), `S = 40 Ω does not halve the deflection (ρ = ${f(get().analysis.pairs[0].rho, 2)}): no G`);
  void o; get().setK1(false);

  /* the rest not noted: a bias a careful student would not have */
  const careful = R.careful({}); const Gc = careful.G;
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); get().setK1(false); const R0 = R.chooseR(22, 3500);
  for (const Rv of [R0 - 300, R0, R0 + 300]) R.pair(Rv);
  const nz = get().analysis; assert.ok(nz.flags.some((x) => /rest of the needle was not noted/.test(x)), 'a notebook with no rest noted says so');
  assert.ok(nz.G < 0.97 * Gc, `and G is ${f(nz.G, 1)} against ${f(Gc, 1)} when the rest is allowed for: a rest of 0.3 division, left in, is a few per cent of G`);
  ok.push('a galvanometer across a cell burns at once (and is replaced); R of 800 Ω slams the needle and bends it — the notebook asks for the rest again; leads reversed hold the needle at zero; a moving needle, K1 out, a shunt across the cell, a half that is not a half, and a rest not noted are each caught');
}

/* ── 5. The shelf, the cells, the truth ────────────────────────────────────────────────────────── */
{
  fresh(); R.rewire([...R.LOOP, ...R.SHUNT]); R.rest(); R.setBox('rb', 3500); get().setK1(true); R.settle(4);
  get().setGalvo(1); assert.equal(get().galv, 0, 'a galvanometer is not changed with K1 in'); assert.ok(get().message?.key === 'key-first', 'and the bench says to take the plug out');
  get().setCell(2); assert.equal(get().cellK, 0, 'nor is the cell');
  get().readReading(); get().setK1(false); get().setGalvo(1); assert.equal(get().galv, 1, 'with K1 out it is'); near(get().p.g.Rg, 120, 1e-9, 'and the new galvanometer is the 120 Ω one');
  assert.ok(get().analysis.flags.some((x) => /another galvanometer or cell/.test(x)), 'rows taken with another galvanometer are not used, and the notebook says so'); assert.equal(get().analysis.nOpen, 0, 'none of them');
  get().reveal(); assert.equal(get().revealed, true, 'the true values are asked for after a reading'); const t = get().truth();
  near(t.G, 120, 1e-9, 'the truth is the galvanometer on the bench'); near(t.E, 2.06, 1e-9, 'and the cell as it really is'); near(t.halfS(3000) , (120 * (3000 + decR(RB, [0, 0, 0, 0]) + 0.12 + 4 * LEAD_R + 0.02)) / (3000 + decR(RB, [0, 0, 0, 0]) + 0.12 + 4 * LEAD_R + 0.02 + 120), 1e-9, 'with the S that would have given a half');
  get().clearRows(); assert.equal(get().revealed, false, 'a cleared notebook keeps nothing of the truth'); get().reveal(); assert.equal(get().revealed, false, 'and asking with no reading shows nothing');
  const run = () => { R.careful({ gal: 1 }); return JSON.stringify(get().rows.map((r) => [r.R, r.S, r.raw])); };
  assert.equal(run(), run(), 'the same actions give the same notebook');
  get().reset(); assert.equal(get().galv, 0, 'a fresh bench puts the first galvanometer back'); near(get().p.g.Rg, 60, 1e-9, 'with its own resistance');
  ok.push('the galvanometer and the cell change only with K1 out, and rows taken with another are not used; the true values come only when asked for after a reading, and are the bench as it was; the same actions give the same notebook; a fresh bench puts the first galvanometer back');
}

console.log('XII-PHY-A04 VERIFIED\n');
ok.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
console.log(`\n${ok.length} checks passed.`);
