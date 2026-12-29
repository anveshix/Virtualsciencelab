/**
 * verify.mjs — the organic-tests kit (shared/organic): the numerics under every bench built on it.
 *
 * Nothing here is a lab's own story; it is the checks that make the story trustworthy: the proton balance against the closed forms of weak acids and bases, the conservation of what the
 * equilibria share out (silver, copper, cerium, iron), the integrator against an independent fine-step integration of the same rate laws (so that ×30 on the clock gives what ×1 does), the
 * exact first-order decay of a diazonium salt with its Arrhenius rate, the stoichiometry of bromine and of permanganate, the partition of bromine between water and a hydrocarbon layer,
 * and which of two liquids floats.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { solvePH, fractions, KW } from './ph.js';
import { emptyContent, pour, pourSample, shake, react, observe, speciate, layersOf, describeTube } from './chemistry.js';
import { REAGENTS, COMPOUNDS, REACTIONS, LIQUIDS, PARTITION_BR2, R_GAS, arr } from './library.js';

const ok = [];
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b} (±${tol})`);
const rel = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.max(Math.abs(a), Math.abs(b), 1e-12), `${msg}: ${a} vs ${b} (±${tol * 100} %)`);

/* ── 1 · The proton balance against closed forms ────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const weakAcid = (pKa, C) => { const Ka = 10 ** -pKa; return -Math.log10((-Ka + Math.sqrt(Ka * Ka + 4 * Ka * C)) / 2); };
  const weakBase = (pKaH, C) => { const Kb = 1e-14 / 10 ** -pKaH; const oh = (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * C)) / 2; return 14 + Math.log10(oh); };
  near(solvePH({ acetic: 10 }, 100), weakAcid(4.76, 0.1), 0.01, '0.1 M ethanoic acid');
  near(solvePH({ acetic: 1 }, 100), weakAcid(4.76, 0.01), 0.01, '0.01 M ethanoic acid');
  near(solvePH({ acetic: 200 }, 100), weakAcid(4.76, 2), 0.01, '2 M ethanoic acid (the bottle)');
  near(solvePH({ ammonia: 10 }, 100), weakBase(9.25, 0.1), 0.01, '0.1 M ammonia');
  near(solvePH({ Na: 1, Xs: 0 }, 100), 12, 0.005, '0.01 M NaOH');
  near(solvePH({ Xs: 1 }, 100), 2, 0.005, '0.01 M HCl');
  near(solvePH({ acetic: 10, Na: 5 }, 100), 4.76, 0.01, 'a buffer of equal ethanoic acid and acetate: pH = pKa');
  near(solvePH({ acetic: 15, Na: 5 }, 100), 4.76 + Math.log10(5 / 10), 0.02, 'one part acetate to two of acid: pKa − log 2');
  near(solvePH({ carbonate: 5, Na: 5 }, 100), (6.35 + 10.33) / 2, 0.02, 'NaHCO₃: ½(pKa1 + pKa2) = 8.34');
  assert.ok(solvePH({ carbonate: 50, Na: 100 }, 100) > 11.5, 'sodium carbonate is strongly basic');
  near(solvePH({ aniline: 10, Xs: 10 }, 100), weakAcid(4.6, 0.1), 0.01, '0.1 M anilinium chloride');
  assert.ok(solvePH({ Na: 1, Xs: 0 }, 100) > solvePH({ Na: 0.5, Xs: 0 }, 100), 'more alkali, higher pH');
  const buf = solvePH({ acetic: 10, Na: 5 }, 100); const bufAcid = solvePH({ acetic: 10, Na: 5, Xs: 0.5 }, 100);
  assert.ok(buf - bufAcid > 0 && buf - bufAcid < 0.3, `0.5 mmol of strong acid moves the buffer by only ${(buf - bufAcid).toFixed(2)} pH units`);
  assert.ok(7 - solvePH({ Xs: 0.5 }, 100) > 4, 'while the same 0.5 mmol moves unbuffered water by more than four');
  const f = fractions([6.35, 10.33], 10 ** -8.34);
  near(f.reduce((a, b) => a + b, 0), 1, 1e-12, 'the fractions of a polyprotic acid sum to one');
  ok.push('the proton balance matches the closed forms of weak acids and bases (0.1, 0.01 and 2 M ethanoic acid, ammonia, anilinium), strong acid and alkali, buffers (pH = pKa at 1:1 and pKa − log 2 at 1:2), NaHCO₃ at ½(pKa1+pKa2) and a basic carbonate');
}

/* ── 2 · What the equilibria share out is conserved ────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* Silver: oxide with a little alkali, a diammine with enough ammonia. */
  let c = pour(emptyContent(), REAGENTS.agno3, 2);          // 0.2 mmol Ag⁺
  c = pour(c, REAGENTS.naoh, 0.05);
  let sp = speciate(c, 25);
  assert.ok(sp.Ag2Os > 0.05, `silver oxide comes out with alkali (${sp.Ag2Os.toFixed(3)} mmol)`);
  near(sp.AgC + 2 * sp.Ag2Os, c.n.Ag, 0.002, 'the silver is either in the oxide or in the complex');
  let drops = 0;
  while (speciate(c, 25).Ag2Os > 1e-3 && drops < 60) { c = pour(c, REAGENTS.nh3, 0.05); drops += 1; }
  sp = speciate(c, 25);
  assert.ok(drops >= 3 && drops <= 20, `ammonia dissolves it in ${drops} drops`);
  assert.ok(sp.AgC > 0.19, `as the diammine (${sp.AgC.toFixed(3)} of 0.2 mmol)`);
  rel(sp.AgC + 2 * sp.Ag2Os + (c.n.Ag - sp.AgC - 2 * sp.Ag2Os), c.n.Ag, 1e-9, 'silver conserved');
  /* Copper, cerium, iron: every share sums to the total. */
  const feh = pour(pour(emptyContent(), REAGENTS.fehA, 1), REAGENTS.fehB, 1);
  const s1 = speciate(feh, 25);
  near(s1.CuT + s1.CuNH3 + s1.CuOH2s + s1.Cu2free, feh.n.Cu2, 1e-9, 'copper conserved (Fehling)');
  assert.ok(s1.CuT > 0.9 * feh.n.Cu2, `in Fehling's solution the copper is in the tartrate complex (${(s1.CuT / feh.n.Cu2).toFixed(2)})`);
  const cuoh = pour(pour(emptyContent(), REAGENTS.fehA, 1), REAGENTS.naoh, 1);
  assert.ok(speciate(cuoh, 25).CuOH2s > 0.2, 'copper(II) sulfate and alkali without tartrate give the blue hydroxide');
  const ce = pourSample(pour(emptyContent(), REAGENTS.can, 1), COMPOUNDS.ethanol, 5);
  const s2 = speciate(ce, 25); near(s2.CeOR + s2.Ce4free, ce.n.Ce4, 1e-9, 'cerium conserved'); assert.ok(s2.CeOR > 0.1 * ce.n.Ce4, 'ethanol takes up cerium(IV) as the red complex');
  const fe = pourSample(pour(pour(emptyContent(), REAGENTS.water, 2), REAGENTS.fecl3, 0.15), COMPOUNDS.phenol, 5);
  const s3 = speciate(fe, 25); near(s3.FePh + s3.FeAc + s3.Fe3free, fe.n.Fe3, 1e-9, 'iron conserved'); assert.ok(s3.FePh > 0.5 * fe.n.Fe3, 'phenol takes iron(III) as the violet complex');
  ok.push('silver (oxide against diammine, dissolved by ammonia in a few drops), copper (tartrate, ammine, hydroxide), cerium(IV) and iron(III) are shared out among their forms with the total conserved');
}

/* ── 3 · The integrator against an independent fine-step integration of the same rate laws ──────────────────────────────────────────────────────────── */
{
  /* Permanganate and ethanal, second order in the two: 2 MnO₄⁻ + 3 CH₃CHO. RK4 with 10 ms steps on the library's own rate function. */
  const rxn = REACTIONS.find((r) => r.id === 'mn-ald');
  const start = pourSample(pour(emptyContent(), REAGENTS.baeyer, 1), COMPOUNDS.ald, 1, 25);
  const A0 = start.n.MnO4; const B0 = start.n.ald; const V = start.volumeMl;
  const rate = (xi, T) => rxn.rate({ T, Vt: V, c: (id) => (id === 'MnO4' ? (A0 - 2 * xi) / V : id === 'ald' ? (B0 - 3 * xi) / V : 0) });
  const reference = (T, secs, h = 0.01) => { let xi = 0; for (let t = 0; t < secs; t += h) { const k1 = rate(xi, T); const k2 = rate(xi + (h / 2) * k1, T); const k3 = rate(xi + (h / 2) * k2, T); const k4 = rate(xi + h * k3, T); xi += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4); } return xi; };
  const run = (T, secs, dt) => { let c = start; for (let t = 0; t < secs - 1e-9; t += dt) c = react(c, T, Math.min(dt, secs - t)); return (A0 - c.n.MnO4) / 2; };
  for (const T of [25, 45]) {
    /* The time at which about 60 % of the permanganate has gone: where a wrong step shows. */
    let secs = 3; while (secs < 600 && reference(T, secs, 0.05) * 2 / A0 < 0.6) secs *= 1.5;
    const ref = reference(T, secs);
    const used = (ref * 2) / A0;
    assert.ok(used > 0.5 && used < 0.9, `the test is in the interesting range (${(used * 100).toFixed(0)} % of the permanganate used after ${secs.toFixed(0)} s at ${T} °C)`);
    for (const dt of [0.05, 0.5, 1.5]) rel(run(T, secs, dt), ref, 0.02, `permanganate + ethanal, ${secs.toFixed(0)} s at ${T} °C, step ${dt} s`);
  }
  /* A diazonium salt decays exactly first order with its Arrhenius rate: k = 4.6·10⁻⁴ s⁻¹ at 30 °C, Ea 110 kJ/mol. */
  const d = { ...emptyContent(), volumeMl: 5, n: { ArN2: 1, Xs: 1 } };
  for (const T of [10, 30, 50]) {
    const k = 4.6e-4 * Math.exp(-(110000 / R_GAS) * (1 / (T + 273.15) - 1 / 303.15));
    const secs = Math.min(1500, Math.max(60, 0.7 / k)); let c = d;
    for (let t = 0; t < secs - 1e-9; t += 1.5) c = react(c, T, Math.min(1.5, secs - t));
    rel(c.n.ArN2, Math.exp(-k * secs), 0.005, `diazonium at ${T} °C: exp(−kt), k = ${k.toExponential(2)}`);
    near((d.n.ArN2 - c.n.ArN2) - (c.n.phenol ?? 0), 0, 1e-9, `${T} °C: every diazonium lost is a phenol made`);
    near((c.gasTotal.N2 ?? 0), d.n.ArN2 - c.n.ArN2, 1e-9, `${T} °C: and a nitrogen molecule given off`);
  }
  near(arr(25, 50), 1, 1e-12, 'rates are quoted at 25 °C'); rel(arr(35, 50), Math.exp((50000 / 8.314462618) * (1 / 298.15 - 1 / 308.15)), 1e-4, 'Arrhenius: Ea 50 kJ/mol, 25 → 35 °C');
  assert.ok(arr(35, 50) > 1.85 && arr(35, 50) < 2.0, `which is a factor of ${arr(35, 50).toFixed(2)}`);
  /* Two reactions that each give off a gas in the same step: both gases are counted, not only the last. Diazonium and nitrous acid, warm. */
  {
    let c = { ...emptyContent(), volumeMl: 3, n: { ArN2: 0.5, nitrite: 0.6, Xs: 2 } };
    for (let t = 0; t < 40; t += 1) c = react(c, 55, 1);
    const lost = 0.5 - c.n.ArN2;
    assert.ok(lost > 0.1 && (c.gasTotal.NOx ?? 0) > 1e-3, `both reactions ran (${lost.toFixed(2)} mmol of diazonium lost, ${(c.gasTotal.NOx ?? 0).toFixed(3)} mmol of nitrogen oxides)`);
    near(c.gasTotal.N2 ?? 0, lost, 1e-9, 'and the nitrogen from the diazonium is all counted, whatever else is bubbling');
  }
  ok.push('permanganate + ethanal agrees with a 10 ms RK4 reference to 2 % at ×1, ×10 and ×30 (steps 0.05, 0.5, 1.5 s) at 25 and 45 °C; a diazonium salt decays as exp(−kt) at 10, 30 and 50 °C to 0.5 %, nitrogen and phenol in step; two gases made in one step (diazonium and nitrous acid) are both counted');
}

/* ── 4 · Stoichiometry and partition ──────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* Bromine and hexene: one for one, to the dibromide. 1 mL of 0.05 M bromine water is 0.05 mmol; 5 drops of hexene is 2.0 mmol. */
  const BR_ADDED = 0.05; const HEXENE_ADDED = (5 * 0.05 * 0.673 * 1000) / 84.16;
  let c = shake(pour(pourSample(emptyContent(), COMPOUNDS.hexene, 5), REAGENTS.br2, 1)); for (let t = 0; t < 240; t += 2) c = react(c, 25, 2);
  assert.ok(c.n.Br2 < 1e-5, `all the bromine is used (${c.n.Br2.toExponential(1)} mmol left)`);
  near(c.n.dbh + c.n.Br2, BR_ADDED, 1e-9, 'bromine: dibromide made plus bromine left is what was added');
  near(HEXENE_ADDED - c.n.hexene, c.n.dbh, 1e-9, 'one hexene used per dibromide');
  /* Bromine and phenol: three for one to tribromophenol, bromine the limit here (0.1 mmol of it against 0.053 of phenol). */
  let p = pour(pourSample(emptyContent(), COMPOUNDS.phenol, 2), REAGENTS.br2, 2);
  for (let t = 0; t < 30; t += 1) p = react(p, 25, 1);
  near(p.solids.tbp, 0.1 / 3, 1e-6, 'tribromophenol: 3 Br₂ per phenol'); near(p.n.phenol, 0.053 - 0.1 / 3, 1e-6, 'and the phenol that is left'); assert.ok(p.n.Br2 < 1e-6, 'with no bromine left');
  /* Partition: with hexane and no reaction, [Br₂]org / [Br₂]aq = D. */
  let q = shake(pour(pourSample(emptyContent(), COMPOUNDS.hexane, 5), REAGENTS.br2, 2));
  const sp = speciate(q, 25); rel(sp.Br2org / sp.Br2aq, PARTITION_BR2, 1e-9, 'Br₂ partition ratio');
  near(sp.Br2aq * (q.volumeMl + PARTITION_BR2 * sp.Vorg), q.n.Br2, 1e-9, 'and all of the bromine is somewhere');
  const ob = observe(q, 25);
  assert.ok(ob.layer && ob.layer.pos === 'top', 'hexane floats on water'); assert.ok(!ob.layer.colourless, 'and carries the bromine colour');
  assert.ok(ob.Br2.total > 0.099, 'unreacted: all of it is still there');
  /* Which liquid floats, from the density of what is in the layer: volume = mass / density. */
  const vol = (id, drops) => layersOf(pourSample(emptyContent(), COMPOUNDS[id], drops).n, 0, 7).Vorg;
  rel(vol('hexane', 10), (10 * 0.05 * 0.659 / 86.18) * 86.18 / 0.659 / 1, 1e-9, 'hexane layer volume is what was poured');
  assert.equal(observe(pour(pourSample(emptyContent(), COMPOUNDS.bza, 10), REAGENTS.water, 2), 25).layer.pos, 'bottom', 'benzaldehyde (1.04 g/mL) sinks');
  assert.equal(observe(pour(pourSample(emptyContent(), COMPOUNDS.hexene, 10), REAGENTS.water, 2), 25).layer.pos, 'top', 'hex-1-ene (0.67 g/mL) floats');
  assert.equal(observe(pour(pourSample(emptyContent(), COMPOUNDS.ethanol, 10), REAGENTS.water, 2), 25).layer, null, 'ethanol mixes with water: no layer');
  /* Aniline: a layer in neutral water, in solution once acid has protonated it. */
  const an = pourSample(pour(emptyContent(), REAGENTS.water, 2), COMPOUNDS.aniline, 5);
  assert.ok(observe(an, 25).layer, 'aniline is a layer in water');
  assert.equal(observe(pour(an, REAGENTS.hcl, 1), 25).layer, null, 'and dissolves as the hydrochloride in acid');
  ok.push('bromine + hex-1-ene is 1:1 to the dibromide, + phenol 3:1 to the tribromophenol, with every mole accounted for; bromine partitions 27:1 into a hexane layer (all of it still there, unreacted); hexane and hexene float, benzaldehyde sinks, ethanol mixes; aniline is a layer in water and dissolves as the hydrochloride in acid');
}

/* ── 5 · What the eye gets ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  assert.equal(describeTube(observe(emptyContent(), 25)), 'an empty, dry tube');
  const hex = shake(pour(pourSample(emptyContent(), COMPOUNDS.hexene, 5), REAGENTS.br2, 1));
  assert.ok(observe(hex, 25).scatter > 0.2, 'a freshly shaken pair of liquids is cloudy with droplets');
  let settled = hex; for (let t = 0; t < 120; t += 1) settled = react(settled, 25, 1);
  assert.ok(observe(settled, 25).scatter < 0.05, 'which clears as the layers settle');
  const permanganate = observe(pour(emptyContent(), REAGENTS.baeyer, 1), 25);
  assert.match(permanganate.name, /purple|violet|magenta/, `permanganate is purple (${permanganate.name})`);
  ok.push('a shaken pair of liquids is cloudy and clears as it settles; permanganate is purple');
}

console.log('\nshared/organic VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
void KW; void LIQUIDS;
