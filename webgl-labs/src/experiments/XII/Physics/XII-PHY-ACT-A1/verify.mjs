/**
 * verify.mjs — XII-PHY-ACT-A1, the resistance and the impedance of an inductor, with and without an iron core.
 *
 * The circuit's physics is the kit's (shared/circuit/verify.mjs, section 14). Here the bench is held to what the sheet says — R from direct current is the copper's, Z from alternating
 * current is √(R² + (2πfL)²), the iron multiplies the second and leaves the first alone — through the readings a careful student takes from two moving-iron needles; and then every
 * slip the sheet warns about is made on purpose: a voltmeter in the wrong place, Z − R taken as plain numbers, a winding let to warm, the key opened with a field in the coil, no zeros.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import * as R from './robot.mjs';
import { COILS, DC, AC, AM, VM, DIAGRAMS, closest, vmAt, fTrue, fNominal, analyse, EMPTY_ANALYSIS, truthOf, coreKey } from './engine/coilbench.js';
import { coilAt, CU_ALPHA } from '../../../../shared/circuit/inductor.js';
import { machine } from './engine/useInductor.js';

const ok = [];
const { get } = R;
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => near(got / want, 1, tol, label);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const grp = (a, key) => { const g = a.groups.find((x) => x.key === key); assert.ok(g, `the notebook has a group ${key}: ${a.groups.map((x) => x.key).join(', ')}`); return g; };
const rowsOf = (pred) => get().rows.filter(pred);
const T = (rows, f) => mean(rows.map((r) => r.truth[f]));
const pct = (x) => `${(x * 100).toFixed(1)} %`;
const fresh = () => { R.fresh(); };

/* ── 1. Direct current finds the copper, and the iron is invisible to it ──────────────────────── */
{
  fresh(); R.noteZeros();
  const a = R.careful({ coil: 'medium', core: 'air', ac: false }); const g = grp(a, 'dc|medium|air');
  const rows = rowsOf((r) => r.supply === 'dc'); assert.equal(rows.length, 4); assert.ok(rows.every((r) => r.ok && r.vmAt === 'coil'));
  rel(g.Z, T(rows, 'R'), 0.04, 'R from the slope of V against I is the winding’s resistance');
  near(g.Z, COILS.medium.R20, 1.0, 'and it is within the sheet’s ± 1 Ω of the 8.6 Ω the label gives the 800-turn coil');
  assert.ok(g.byFit && g.spread > 2.5, 'V against I is a line over a wide range of current'); assert.ok(a.flags.length === 0, `a careful direct-current notebook has nothing to say against it: ${a.flags}`);
  const z = { air: g.Z };
  for (const core of ['rod', 'lam']) { R.wireUp('dc'); R.setCoil('medium', core); for (const tap of R.DC_TAPS) R.take({ supply: 'dc', tap }); z[core] = grp(get().analysis, `dc|medium|${core}`).Z; }
  rel(z.rod, z.air, 0.02, 'a solid iron rod in the coil leaves R as it was'); rel(z.lam, z.air, 0.02, 'and so does the laminated core');
  const j = mean(rowsOf((r) => r.core === 'lam').map((r) => r.truth.R)); rel(j, mean(rowsOf((r) => r.core === 'air').map((r) => r.truth.R)), 0.01, 'the bench agrees: the copper’s resistance does not depend on the core');
  ok.push(`direct current: R = ${g.Z.toFixed(2)} ± ${g.dZ.toFixed(2)} Ω from the slope of V against I (the winding was ${T(rows, 'R').toFixed(2)} Ω at ${T(rows, 'T').toFixed(0)} °C; the label says ${COILS.medium.R20}); with the solid rod ${z.rod.toFixed(2)} and the laminated core ${z.lam.toFixed(2)}: the iron changes nothing the copper does`);
}

/* ── 2. Alternating current: Z = V/I, X_L = √(Z² − R²), L = X_L / 2πf ─────────────────────────── */
{
  fresh(); R.noteZeros(); const a = R.careful({ coil: 'medium', core: 'air' });
  const d = grp(a, 'dc|medium|air'); const g = grp(a, 'ac|medium|air|50'); const rows = rowsOf((r) => r.supply === 'ac');
  const f = fTrue(get()); assert.ok(Math.abs(f - 50) > 0.01 && Math.abs(f - 50) < 1, `the mains are ${f.toFixed(2)} Hz, not 50`);
  rel(g.Z, T(rows, 'Z'), 0.04, 'Z = V/I from the slope is the coil’s impedance'); rel(g.Z / d.Z, 3.1, 0.12, 'Z is three times R for the empty 800-turn coil at 50 Hz, as the sheet says (28 Ω against 8.6)');
  assert.ok(Math.abs(g.X - Math.sqrt(g.Z ** 2 - d.Z ** 2)) < 1e-9, 'X_L is taken in quadrature'); rel(g.L, T(rows, 'L') * (f / 50), 0.05, 'and L from it is the coil’s, but for the mains not being 50 Hz exactly');
  near(g.L, 0.085, 0.01, 'within the sheet’s tolerance of 0.085 H'); assert.ok(g.dL > 0 && g.dL < 0.01, `with an uncertainty (${g.dL})`);
  const arith = (g.Z - d.Z) / (2 * Math.PI * 50); assert.ok(arith < 0.8 * g.L, `taking Z − R as plain numbers gives ${arith.toFixed(4)} H, ${pct(1 - arith / g.L)} too small`);
  ok.push(`alternating current at ${f.toFixed(2)} Hz (the panel says 50): Z = ${g.Z.toFixed(2)} Ω against the coil's ${T(rows, 'Z').toFixed(2)}, X_L = ${g.X.toFixed(1)} Ω, L = ${g.L.toFixed(4)} ± ${g.dL.toFixed(4)} H (the coil's ${T(rows, 'L').toFixed(4)} at ${f.toFixed(1)} Hz); Z − R as plain numbers would have given ${arith.toFixed(4)} H`);
}

/* ── 3. The iron multiplies the impedance; how much depends on the iron ────────────────────────── */
{
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air' });
  for (const core of ['rod', 'lam']) R.careful({ coil: 'medium', core, dc: false, zeros: false });
  const a = get().analysis; const air = grp(a, 'ac|medium|air|50'); const rod = grp(a, 'ac|medium|rod|50'); const lam = grp(a, 'ac|medium|lam|50');
  const f = fTrue(get());
  assert.ok(lam.Z / air.Z > 7.5 && lam.Z / air.Z < 10.5, `laminated iron multiplies Z by ${(lam.Z / air.Z).toFixed(1)}`); assert.ok(rod.Z / air.Z > 2.5 && rod.Z / air.Z < 4.2, `the solid rod by ${(rod.Z / air.Z).toFixed(1)}`);
  near(lam.vsAir, lam.Z / air.Z, 1e-9, 'the notebook sets each against the empty coil');
  rel(lam.L, T(rowsOf((r) => r.core === 'lam' && r.supply === 'ac'), 'L') * (f / 50), 0.08, 'L with the laminated core from the notebook is the coil’s'); assert.ok(lam.L > 8 * air.L, `about nine times the empty coil's (${lam.L.toFixed(3)} against ${air.L.toFixed(4)} H)`);
  const rr = rowsOf((r) => r.core === 'rod' && r.supply === 'ac'); assert.ok(T(rr, 'Rloss') > 30 && T(rowsOf((r) => r.core === 'lam' && r.supply === 'ac'), 'Rloss') > 5, 'the iron adds a loss resistance that direct current never sees');
  assert.ok(rod.L > 1.05 * T(rr, 'L') * (f / 50), `a solid rod’s loss is not in the R from direct current, so the L taken from it is too big (${rod.L.toFixed(3)} against ${T(rr, 'L').toFixed(3)} H)`);
  ok.push(`iron in the coil at 50 Hz: Z = ${air.Z.toFixed(1)} (empty), ${rod.Z.toFixed(1)} (solid rod, ×${(rod.Z / air.Z).toFixed(1)}), ${lam.Z.toFixed(1)} Ω (laminated, ×${(lam.Z / air.Z).toFixed(1)}); L = ${air.L.toFixed(3)}, ${rod.L.toFixed(3)} and ${lam.L.toFixed(3)} H; the rod’s eddy-current loss of ${T(rr, 'Rloss').toFixed(0)} Ω is not in the R from direct current, so its L comes out ${pct(rod.L / (T(rr, 'L') * (f / 50)) - 1)} high`);
}

/* ── 4. Pushing the core in: Z rises smoothly, and L is not worked out for a core part-way ─────── */
{
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air', ac: false });
  const z = [];
  for (const x of [0, 0.25, 0.5, 0.75, 1]) { R.wireUp('ac'); R.setCoil('medium', 'lam', x); R.take({ supply: 'ac', tap: 3 }); z.push(get().rows.at(-1).truth.Z); }
  assert.ok(z.every((v, i) => i === 0 || v > z[i - 1]), `Z rises as the core goes in: ${z.map((v) => v.toFixed(0)).join(' < ')} Ω`); assert.ok(z[2] > 2 * z[0] && z[2] < 0.7 * z[4], 'half-way it is well between the empty coil and the full one');
  const key = Object.keys(R.get().analysis.groups.reduce((o, g) => ({ ...o, [g.key]: 1 }), {})); assert.ok(key.some((k) => /lam~0\.5/.test(k)), `a core half in is a group of its own: ${key}`);
  const half = get().analysis.groups.find((g) => /lam~0\.5/.test(g.key)); assert.equal(half.L, null); assert.match(get().analysis.flags.join(' '), /part-way in/);
  ok.push(`the core pushed in (0, ¼, ½, ¾, all the way) at the same tap: Z = ${z.map((v) => v.toFixed(0)).join(', ')} Ω; a core half in is its own group in the notebook, and the inductance is not worked out for it`);
}

/* ── 5. Frequency: X_L ∝ f for air; the iron’s inductance falls as the frequency climbs ───────── */
{
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air', ac: false });
  const L = {}; const Z = {};
  for (const core of ['air', 'rod', 'lam']) for (const [f, label] of [[0, 50], [1, 100], [3, 200], [5, 400]]) {
    R.wireUp('ac', { across: 'am+coil' }); R.setCoil('medium', core); for (const tap of core === 'air' ? [0, 1, 2, 3, 4] : [1, 2, 3, 4]) R.take({ supply: 'ac', tap, f });
    const g = grp(get().analysis, `ac|medium|${core}|${label}|am+coil`); L[`${core}${label}`] = g.L; Z[`${core}${label}`] = g.Z;
  }
  for (const f of [100, 200, 400]) near(L[`air${f}`] / L.air50, 1, 0.09, `an empty coil has the same L at ${f} Hz (${L[`air${f}`].toFixed(4)} against ${L.air50.toFixed(4)}); the meters are good to two or three per cent`);
  near(Z.air400 / Z.air50, 8, 1.2, 'and Z climbs ∝ f once X_L is well above R');
  assert.ok(L.rod400 < 0.5 * L.rod50, `eddy currents in a solid rod cut its effect with frequency: L ${L.rod50.toFixed(3)} → ${L.rod400.toFixed(3)} H`);
  assert.ok(L.lam400 / L.lam50 > 0.6 && L.lam400 / L.lam50 < 0.95, `laminations hold the iron’s effect up far better: L ${L.lam50.toFixed(3)} → ${L.lam400.toFixed(3)} H (${pct(L.lam400 / L.lam50)} of its 50 Hz value)`);
  const lamLoss = (f) => T(rowsOf((r) => r.core === 'lam' && r.supply === 'ac' && r.f === f), 'Rloss'); assert.ok(lamLoss(400) > 10 * lamLoss(50), `and the loss resistance of the iron climbs much faster than f (${lamLoss(50).toFixed(0)} → ${lamLoss(400).toFixed(0)} Ω)`);
  ok.push(`frequency 50 → 400 Hz: the empty coil’s L stays ${L.air50.toFixed(4)}…${L.air400.toFixed(4)} H (Z ×${(Z.air400 / Z.air50).toFixed(1)}); the solid rod’s falls ${L.rod50.toFixed(3)} → ${L.rod400.toFixed(3)} H; the laminated core’s ${L.lam50.toFixed(3)} → ${L.lam400.toFixed(3)} H, with its iron loss rising ${lamLoss(50).toFixed(0)} → ${lamLoss(400).toFixed(0)} Ω`);
}

/* ── 6. Where the voltmeter goes: across the coil alone loads a high impedance; across the ammeter too adds the ammeter’s ── */
{
  fresh(); R.noteZeros();
  R.careful({ coil: 'medium', core: 'lam', across: 'coil', f: 5 }); let a = get().analysis; const viaCoil = grp(a, 'ac|medium|lam|400');
  const rows = rowsOf((r) => r.supply === 'ac'); const truth = T(rows, 'Z');
  assert.ok(viaCoil.Z < 0.65 * truth, `laminated core at 400 Hz with the voltmeter across the coil alone: V/I = ${viaCoil.Z.toFixed(0)} Ω against the coil's ${truth.toFixed(0)}, because the ammeter counted the voltmeter’s current too`);
  assert.match(a.flags.join(' '), /counted the voltmeter's current as well/, 'the notebook says so, from numbers a student has');
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'lam', across: 'am+coil', f: 5 }); a = get().analysis; const viaBoth = grp(a, 'ac|medium|lam|400|am+coil'); const rows2 = rowsOf((r) => r.supply === 'ac');
  rel(viaBoth.Z, T(rows2, 'Z'), 0.1, 'across the ammeter and the coil together the ammeter reads the coil’s current and only that: Z within 10 %'); assert.ok(!/counted the voltmeter/.test(a.flags.join(' ')));
  assert.ok(rows2.every((r) => r.vmAt === 'am+coil' && /across the ammeter and the coil/.test(r.note)));
  /* and on a low-resistance coil the same place adds the ammeter’s own ohms */
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air', ac: false, across: 'coil' });
  R.careful({ coil: 'medium', core: 'air', ac: false, zeros: false, across: 'am+coil' }); const a3 = get().analysis; const rc = grp(a3, 'dc|medium|air').Z; const rb = grp(a3, 'dc|medium|air|am+coil').Z;
  const am = mean(get().rows.slice(4).map((r) => AM.ranges[r.rangeA].r)); assert.ok(rb - rc > 0.5 * am && rb - rc < 2.5 * am, `across the ammeter too, R comes out ${rb.toFixed(2)} against ${rc.toFixed(2)} Ω: higher by about the ammeter's ${am.toFixed(2)} Ω`);
  assert.match(a3.flags.join(' '), /includes the ammeter's own/);
  /* classification of the wiring */
  fresh(); R.wireUp('dc'); assert.equal(vmAt(get().leads), 'coil'); R.wireUp('dc', { across: 'am+coil' }); assert.equal(vmAt(get().leads), 'am+coil');
  R.wireUp('dc'); get().disconnect(get().leads.find((l) => l.a === 'vm.-').id); get().connect('vm.-', 'dc.-'); assert.equal(vmAt(get().leads), 'coil', 'a lead from the coil’s far end to the supply’s return is the same point');
  R.wireUp('dc'); get().disconnect(get().leads.find((l) => l.a === 'vm.-').id); get().connect('vm.-', 'am.-'); assert.equal(vmAt(get().leads), 'other', 'the voltmeter across the ammeter alone is neither');
  ok.push(`the voltmeter’s place: at 400 Hz with the laminated core, across the coil alone V/I = ${viaCoil.Z.toFixed(0)} Ω (the coil: ${truth.toFixed(0)}); across the ammeter and the coil together ${viaBoth.Z.toFixed(0)} Ω; on the empty coil on direct current that second place adds the ammeter’s ${am.toFixed(2)} Ω; the notebook names whichever error the student has made`);
}

/* ── 7. Wiring: either way round, the rheostat, and what is not the circuit of the sheet ───────── */
{
  fresh(); R.wireUp('dc'); let c = closest(get().leads); assert.ok(c.same && c.supply === 'dc' && !c.rheostat && c.across === 'coil', 'the sheet’s circuit on the direct supply');
  R.wireUp('ac', { rheostat: true }); c = closest(get().leads); assert.ok(c.same && c.supply === 'ac' && c.rheostat, 'with the rheostat in');
  R.wireUp('dc'); get().disconnect(get().leads.find((l) => l.a === 'dc.+').id); get().connect('dc.-', 'key.1'); get().disconnect(get().leads.find((l) => l.a === 'coil.B').id); get().connect('coil.B', 'dc.+');
  c = closest(get().leads); assert.ok(c.same, 'a direct supply connected the other way round is the same circuit to a coil and moving-iron meters');
  R.wireUp('dc'); get().disconnect(get().leads.find((l) => l.a === 'am.-').id); c = closest(get().leads); assert.ok(!c.same && c.missing.length >= 1, 'a missing lead is named');
  assert.equal(Object.keys(DIAGRAMS).length, 8);
  ok.push('wiring: the circuit of the sheet is recognised on either supply, with or without the rheostat, with the voltmeter in either place and with any moving-iron meter, key or supply reversed; a missing lead is named');
}

/* ── 8. The winding warms: its resistance follows, and the bench says so ─────────────────────── */
{
  fresh(); R.noteZeros(); R.wireUp('dc'); R.setCoil('medium', 'air'); R.bigRanges(); get().setVmRange(1); get().setDcTap(5); get().setKey(true); R.settle(7); get().readMeters();
  const cold = get().rows.at(-1); const T0 = cold.truth.T; R.settle(900); get().readMeters(); const hot = get().rows.at(-1); const dT = hot.truth.T - T0;
  assert.ok(dT > 8 && dT < 30, `the winding warmed by ${dT.toFixed(1)} K in 15 minutes with ${hot.truth.I.toFixed(2)} A in it`);
  near(hot.truth.R / cold.truth.R, 1 + CU_ALPHA * dT, 0.006, `R rose by ${pct(hot.truth.R / cold.truth.R - 1)}: copper’s 0.39 % per kelvin`);
  near(hot.truth.V / hot.truth.I / (cold.truth.V / cold.truth.I), 1, 0.07, 'V/I is the winding’s, so it rose with it'); assert.ok(hot.truth.V / hot.truth.I > 1.05 * cold.truth.V / cold.truth.I);
  assert.match(hot.note, /coil (warm|hot)/, `the row says the coil was warm: ${hot.note}`); assert.ok(get().analysis.flags.some((f) => /warm to the touch or hotter/.test(f)));
  get().setDcTap(0); get().setKey(false); R.settle(1200); assert.ok(get().p.coil.T.medium < T0 + 5, `with the key out the coil cools (${(T0 + dT).toFixed(1)} → ${get().p.coil.T.medium.toFixed(1)} °C)`);
  /* a small coil on the highest tap heats past what is comfortable */
  fresh(); R.wireUp('dc'); R.setCoil('small', 'air'); R.bigRanges(); get().setDcTap(5); get().setKey(true); R.settle(1500); assert.ok(get().p.coil.T.small > 70, `the small coil reached ${get().p.coil.T.small.toFixed(0)} °C`);
  assert.ok(get().incidents.some((i) => /hot/i.test(i.text)), 'and the bench noticed'); get().setDcTap(0); get().setKey(false);
  ok.push(`a winding with ${hot.truth.I.toFixed(2)} A in it warmed ${dT.toFixed(1)} K in 15 minutes, its R rising ${pct(hot.truth.R / cold.truth.R - 1)} and V/I with it; the row and the notebook say it was warm; the small coil on the highest tap passed 70 °C and the bench said so`);
}

/* ── 9. The supply is not what its tap says ─────────────────────────────────────────────────── */
{
  fresh(); R.wireUp('ac'); R.setCoil('medium', 'air'); R.bigRanges(); get().setAcTap(4); get().setKey(true); R.settle(4); const t = truthOf(get());
  assert.ok(t.V < 12 && t.V > 0.9 * 12, `the 12 V tap puts ${t.V.toFixed(2)} V across the coil on alternating current`);
  R.wireUp('dc'); R.setCoil('medium', 'air'); R.bigRanges(); get().setDcTap(5); get().setKey(true); R.settle(4); const d = truthOf(get());
  assert.ok(d.V < 0.93 * 12 && d.V > 0.8 * 12, `and ${d.V.toFixed(2)} V on direct current, the eliminator’s ${DC.r} Ω and the ammeter taking their share`);
  assert.equal(machine.state, 'live');
  /* a lead across the coil on the alternating supply: the supply cuts out */
  R.wireUp('ac'); R.setCoil('medium', 'air'); R.bigRanges(); get().connect('coil.A', 'coil.B'); get().setAcTap(4); get().setKey(true); R.settle(6);
  assert.equal(machine.state, 'tripped', 'a lead across the coil on the 12 V tap: the supply cuts out');
  get().replace(); R.wireUp('ac'); R.bigRanges(); get().setAcTap(0); get().setKey(true); R.settle(2); assert.equal(machine.state, 'live', 'and with the fault cleared it comes back');
  ok.push(`the tap is not the voltage: 12 V alternating puts ${t.V.toFixed(2)} V across the empty coil, 12 V direct ${d.V.toFixed(2)} V; a lead across the coil on the alternating supply trips it`);
}

/* ── 10. Meters: moving-iron reads direct and alternating current alike; a needle against its stop ─── */
{
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air' });
  const rs = get().rows.filter((r) => r.ok && !/fifth/.test(r.note)); let worst = 0;
  for (const r of rs) worst = Math.max(worst, Math.abs(r.I / r.truth.Iam - 1), Math.abs(r.V / r.truth.Vvm - 1));
  assert.ok(rs.length >= 6 && worst < 0.08, `every reading of a needle on a decent stretch of its scale is within ${pct(worst)} of what the meter is carrying (direct and alternating alike)`);
  R.wireUp('ac'); R.setCoil('medium', 'air'); get().setVmRange(1); get().setAmRange(1); get().setAcTap(4); get().setKey(true); R.settle(4); get().setAmRange(0); R.settle(0.3); get().readMeters(); const r = get().rows.at(-1);
  assert.ok(!r.ok && /right-hand stop/.test(r.note), `0.4 A on the 0.1 A range: ${r.note}`); assert.ok(get().analysis.left >= 1 && /left out/.test(get().analysis.flags.join(' ')));
  ok.push(`one pair of moving-iron meters read both supplies: every usable reading is within ${pct(worst)} of what the meter carried; 0.4 A on the 0.1 A range presses the stop and that row is left out`);
}

/* ── 11. Opening the key with a field in the coil ────────────────────────────────────────────── */
{
  fresh(); R.wireUp('dc'); R.setCoil('medium', 'lam'); R.bigRanges(); get().setDcTap(4); get().setKey(true); R.settle(5); get().setKey(false);
  assert.equal(get().kicks.length, 1); assert.equal(get().message?.key, 'kick'); assert.ok(get().kicks[0].E > 0.15, `${get().kicks[0].E.toFixed(2)} J in the field`); assert.match(get().analysis.flags.join(' '), /sparks at the contacts/);
  fresh(); R.wireUp('dc'); R.setCoil('medium', 'air'); R.bigRanges(); get().setDcTap(4); get().setKey(true); R.settle(5); get().setKey(false); assert.equal(get().kicks.length, 0, 'the empty coil has too little field to spark');
  fresh(); R.wireUp('dc'); R.setCoil('medium', 'lam'); R.bigRanges(); get().setDcTap(4); get().setKey(true); R.settle(5); get().setDcTap(0); R.settle(3); get().setKey(false); assert.equal(get().kicks.length, 0, 'with the supply turned down first the key opens quietly');
  ok.push('the key opened on 0.86 A in the iron-cored coil sparks (its field held 0.3 J) and the notebook says so; the empty coil, or a supply turned down first, opens quietly');
}

/* ── 12. What the notebook says of shortcuts ──────────────────────────────────────────────────── */
{
  const has = (re) => get().analysis.flags.some((f) => re.test(f));
  fresh(); R.careful({ coil: 'medium', core: 'air', zeros: false }); assert.ok(has(/zero error of a meter was not found/), 'no zeros noted');
  fresh(); R.noteZeros(); R.wireUp('ac'); R.setCoil('medium', 'air'); for (const tap of [1, 2, 3]) R.take({ supply: 'ac', tap }); assert.ok(has(/No direct-current readings for the 800 turns coil/), 'alternating readings with no direct ones: R is not known'); assert.equal(get().analysis.groups[0].L, null);
  fresh(); R.noteZeros(); R.wireUp('dc'); R.setCoil('medium', 'air'); for (const tap of [2, 3]) R.take({ supply: 'dc', tap }); assert.ok(has(/two readings give a ratio but not a line/), 'two readings');
  fresh(); R.noteZeros(); R.wireUp('dc'); R.setCoil('medium', 'air'); for (const tap of [3, 3, 3, 3]) R.take({ supply: 'dc', tap }); assert.ok(has(/currents are bunched/), 'four readings at the same tap');
  fresh(); R.noteZeros(); R.wireUp('dc'); R.setCoil('medium', 'air'); for (const tap of R.DC_TAPS) R.take({ supply: 'dc', tap, eye: 'left' }); assert.ok(has(/eye to one side/), 'eye to one side');
  fresh(); R.careful({ coil: 'medium', core: 'air', ac: false }); R.wireUp('dc'); R.bigRanges(); get().setDcTap(2); get().setKey(true); R.settle(3); get().readZeros(); assert.ok(has(/read with current flowing/), 'a “zero” with current flowing');
  ok.push('the notebook names each shortcut: no zeros, alternating readings with no direct ones, two readings, bunched currents, an eye to one side, a “zero” read with current flowing');
}

/* ── 13. The three coils: R ∝ N and L ∝ N² ─────────────────────────────────────────────────── */
{
  fresh(); R.noteZeros(); const out = {};
  for (const coil of ['small', 'medium', 'large']) { R.careful({ coil, core: 'air', zeros: false }); const a = get().analysis; out[coil] = { R: grp(a, `dc|${coil}|air`).Z, L: grp(a, `ac|${coil}|air|50`).L, truthR: T(rowsOf((r) => r.coil === coil && r.supply === 'dc'), 'R'), truthL: T(rowsOf((r) => r.coil === coil && r.supply === 'ac'), 'L') }; }
  near(out.medium.truthR / out.small.truthR, 2, 0.15, 'twice the turns, twice the resistance'); near(out.large.truthR / out.medium.truthR, 2, 0.15, 'and again');
  near(out.large.truthL / out.small.truthL, 16, 2.5, `L ∝ N²: the large coil’s inductance is sixteen times the small one’s (${out.large.truthL.toFixed(3)} against ${out.small.truthL.toFixed(4)} H)`);
  for (const c of ['small', 'medium', 'large']) { rel(out[c].R, out[c].truthR, 0.06, `${c}: the R the notebook finds is the winding’s`); rel(out[c].L, out[c].truthL, 0.09, `${c}: and so is its L`); }
  assert.ok(out.medium.R / out.small.R > 1.8 && out.medium.R / out.small.R < 2.4 && out.large.L / out.small.L > 12 && out.large.L / out.small.L < 20, 'and the student’s own figures show R ∝ N and L ∝ N² to within their scatter');
  ok.push(`the three coils: R = ${out.small.R.toFixed(2)}, ${out.medium.R.toFixed(2)}, ${out.large.R.toFixed(2)} Ω for 400, 800, 1600 turns (×2 each time); L = ${out.small.L.toFixed(4)}, ${out.medium.L.toFixed(4)}, ${out.large.L.toFixed(4)} H (×4 each time)`);
}

/* ── 14. The bench keeps its truth until asked; the same seed gives the same bench ────────────── */
{
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air' }); assert.equal(get().revealed, false); const first = JSON.stringify(get().rows);
  get().reveal(); assert.equal(get().revealed, true); const t = get().truth(); assert.ok(t.fTrue > 49 && t.fTrue < 51 && Math.abs(t.fTrue - 50) > 0.001, 'the mains are not 50 Hz to the last digit'); assert.ok(t.k.medium.R > 0.9 && t.k.medium.R < 1.1 && t.k.medium.L > 0.9 && t.k.medium.L < 1.1, 'the coil is not quite what its label says');
  fresh(); R.noteZeros(); R.careful({ coil: 'medium', core: 'air' }); assert.equal(JSON.stringify(get().rows), first, 'the same seed and the same hands give the same notebook');
  get().clearNotebook(); get().reveal(); assert.equal(get().revealed, false, 'nothing to compare with an empty notebook'); assert.equal(get().message.key, 'nothing-yet'); assert.equal(analyse({ rows: [], zeroRows: [], kicks: [] }).used, EMPTY_ANALYSIS.used);
  R.wireUp('dc'); get().setKey(true); R.settle(1); assert.equal(machine.state, 'live'); get().setKey(false); R.settle(1); assert.equal(machine.state, 'dead'); get().setKey(true); R.settle(1); assert.equal(machine.state, 'live');
  assert.equal(coreKey({ core: 'rod', x: 0.02 }), 'air'); assert.equal(coreKey({ core: 'rod', x: 0.5 }), 'rod~0.5'); assert.equal(fNominal(get()), AC.freqs[get().p.ac.fk]); assert.ok(VM.rPerV === 100 && AM.ranges.length === 3);
  ok.push('the true values are kept back until `reveal`; the same seed and the same hands give the same notebook; the bench is a machine, dead ⇄ live, that follows the plug');
}

console.log('\nXII-PHY-ACT-A1 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
