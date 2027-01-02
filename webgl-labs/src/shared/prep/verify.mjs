/**
 * verify.mjs — the preparations kit (crystalliser, thermal, isolation), held to arithmetic that does not use the code under test.
 *
 * The crystalliser is XI-CHE-B03's engine generalised to a salt of several ions, so the first thing it must do is BE B03 when the salt has one
 * ion: CuSO₄·5H₂O is worked out here by B03's own closed form and compared with the kit's bisection. Then the one thing that is new — the ion
 * product — is checked against a double salt by hand (Ksp = 16m⁵ for FeSO₄·(NH₄)₂SO₄), including the common-ion effect. Then conservation, the time
 * it takes a bath to boil, the temperature a dish reaches on it, and what a wash does.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { solubility, anhydrousCrystallised } from '../../experiments/XI/Chemistry/XI-CHE-B03/engine/crystallisation.js';
import { SOLUTES, SOLVENTS } from '../../experiments/XI/Chemistry/XI-CHE-B03/engine/solutes.js';
import * as K from './crystalliser.js';
import * as T from './thermal.js';
import * as I from './isolation.js';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const rel = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol * Math.abs(want), `${label}: got ${got}, wanted ${want} within ${100 * tol} %`);

/* ── The salts: one with a single ion (B03's CuSO₄·5H₂O), one a double salt (Mohr's) ───────────────────────────────────────────────────────── */
const cu = SOLUTES.copperSulphate;
const CU = {
  ions: [{ id: 'Cu', nu: 1 }], hydrate: 5, M: cu.molarMassCrystal, Manh: cu.molarMassAnhydrous, density: cu.density,
  mSat: (tC) => (10 * solubility(cu.solubilityWater, tC)) / cu.molarMassAnhydrous,         // mol per kg of water: s g per 100 g of water
};
const MOHR_M = 392.14;
const mohrM = (tC) => (26.9 * Math.exp((16000 / 8.314462618) * (1 / 293.15 - 1 / (tC + 273.15))) / MOHR_M) / (0.1 + 0.10809 * (26.9 * Math.exp((16000 / 8.314462618) * (1 / 293.15 - 1 / (tC + 273.15))) / MOHR_M));
const MOHR = { ions: [{ id: 'Fe', nu: 1 }, { id: 'NH4', nu: 2 }, { id: 'SO4', nu: 2 }], hydrate: 6, M: MOHR_M, Manh: 284.05, density: 1.86, mSat: mohrM };

/* ── 1 · With one ion, the kit IS B03 ─────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const water = SOLVENTS.water ?? Object.values(SOLVENTS).find((s) => s.id === 'water');
  for (const [A, W, tC] of [[40, 100, 20], [40, 100, 5], [55, 100, 20], [30, 60, 10], [20, 100, 40]]) {
    const b03 = Math.max(0, anhydrousCrystallised({ anhydrous: A, freeWater: W, solute: cu, solvent: water, tC }));
    const nCu = A / cu.molarMassAnhydrous;
    const eq = K.equilibriumCrystals(CU, { Cu: nCu }, W / 1000, tC);
    const kitG = eq * cu.molarMassAnhydrous;
    near(kitG, b03, Math.max(0.02, 2e-4 * b03), `B03 and the kit agree on the anhydrous salt that comes out of ${A} g in ${W} g of water at ${tC} °C`);
  }
  const A = 40; const nCu = A / cu.molarMassAnhydrous;
  near(K.supersaturation(CU, { Cu: nCu }, 0.1, 0, 20), (nCu / 0.1) / CU.mSat(20), 1e-12, 'for one ion S is dissolved over saturated');
  near(K.ksp(CU, 20), CU.mSat(20), 1e-12, 'for one ion Ksp is the saturated molality');
  near(K.saturationTemperatureC(CU, { Cu: nCu }, 0.1), 60, 0.05, 'a solution of 40 g in 100 g of water is saturated at 60 °C, which is where the handbook table says 40 g dissolves');
  const satHandbook = (() => { let lo = 0; let hi = 100; for (let i = 0; i < 60; i += 1) { const mid = 0.5 * (lo + hi); if (solubility(cu.solubilityWater, mid) < 33) lo = mid; else hi = mid; } return 0.5 * (lo + hi); })();
  near(K.saturationTemperatureC(CU, { Cu: 33 / cu.molarMassAnhydrous }, 0.1), satHandbook, 0.05, 'and for 33 g the temperature the handbook table gives between its points');
  ok.push('one ion: the kit gives B03’s mass of crystal for five charges of CuSO₄·5H₂O (to 0.02 %), Ksp is the saturated molality, S is dissolved over saturated, and the saturation temperature matches the handbook table');
}

/* ── 2 · A double salt: the ion product ──────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  for (const tC of [0, 20, 60, 85]) {
    const m = MOHR.mSat(tC);
    rel(K.ksp(MOHR, tC), 16 * m ** 5, 1e-12, `Ksp of FeSO₄·(NH₄)₂SO₄ at ${tC} °C is (m)(2m)²(2m)² = 16 m⁵`);
  }
  assert.equal(K.nuTotal(MOHR), 5, 'five ions to a formula unit');
  near(K.hydrateKg(MOHR), 6 * 0.018015, 1e-12, 'six waters of crystallisation');
  /* A saturated equimolar solution has S = 1 and an ion product equal to Ksp. */
  const W0 = 0.1; const m20 = MOHR.mSat(20);
  const nSat = m20 * W0;
  const sat = { Fe: nSat, NH4: 2 * nSat, SO4: 2 * nSat };
  near(K.supersaturation(MOHR, sat, W0, 0, 20), 1, 1e-9, 'S is exactly 1 for the equimolar solution at its own saturation molality');
  near(K.supersaturation(MOHR, sat, W0, 0, 40), (1 / (MOHR.mSat(40) / m20)), 1e-9, 'and falls to m(20)/m(40) when it is warmed to 40 °C');
  assert.ok(K.supersaturation(MOHR, sat, W0, 0, 5) > 1.2, 'cooled to 5 °C the same solution is supersaturated');
  /* The common-ion effect: the same iron with twice the ammonium sulphate leaves much less iron in solution at equilibrium. */
  const nFe = 0.04; const W = 0.02; const tC = 20;
  const equi = K.equilibriumCrystals(MOHR, { Fe: nFe, NH4: 2 * nFe, SO4: 2 * nFe }, W, tC);
  const excess = K.equilibriumCrystals(MOHR, { Fe: nFe, NH4: 4 * nFe, SO4: 3 * nFe }, W, tC);
  assert.ok(excess > equi * 1.1, `an excess of (NH₄)₂SO₄ brings more of the double salt out of the same liquor (${(equi * MOHR_M).toFixed(2)} g → ${(excess * MOHR_M).toFixed(2)} g)`);
  /* At equilibrium the ion product of what is left equals Ksp (to the bisection's tolerance). */
  for (const tot of [{ Fe: nFe, NH4: 2 * nFe, SO4: 2 * nFe }, { Fe: nFe, NH4: 4 * nFe, SO4: 3 * nFe }]) {
    const n = K.equilibriumCrystals(MOHR, tot, W, tC);
    rel(K.ionProduct(MOHR, tot, W, n), K.ksp(MOHR, tC), 1e-6, 'at equilibrium the ion product is Ksp');
  }
  /* What comes out is never more than the limiting ion allows. */
  near(K.maxCrystals(MOHR, { Fe: 0.01, NH4: 0.04, SO4: 0.04 }, 1), 0.01, 1e-12, 'iron limits the crystal');
  near(K.maxCrystals(MOHR, { Fe: 0.05, NH4: 0.04, SO4: 0.1 }, 1), 0.02, 1e-12, 'ammonium limits it (two per formula unit)');
  ok.push('a double salt: Ksp = 16 m⁵ at four temperatures, S = 1 exactly at the saturation molality and m(20)/m(T) off it, equilibrium has IP = Ksp, and excess (NH₄)₂SO₄ brings more crystal out (common-ion effect); the limiting ion caps the crystal');
}

/* ── 3 · Time: nucleation integrated, growth surface-limited, conservation ───────────────────────────────────────────────────────────────── */
{
  const W0 = 0.0235; const nFe = 0.0252;                                     // ≈ the 7 g / 3.5 g / 20 mL charge
  const tot = { Fe: nFe, NH4: 2 * nFe, SO4: 2 * nFe };
  const hold = (st, tC, s) => K.holdCrystals(st, MOHR, tC, s);
  /* A hot clear solution stays clear; cooled it comes out, slowly at first and then fast, and ends at equilibrium. */
  let st = K.newCrystals(tot, W0);
  st = hold(st, 80, 600);
  assert.equal(st.nC, 0, 'nothing crystallises from a clear solution held at 80 °C');
  const S25 = K.supersaturation(MOHR, tot, W0, 0, 25);
  assert.ok(S25 > 1.3, `the solution is well supersaturated at 25 °C (S = ${S25.toFixed(2)})`);
  const times = [60, 300, 1800, 7200, 28800].map((t) => ({ t, n: hold(K.newCrystals(tot, W0), 25, t).nC }));
  for (let i = 1; i < times.length; i += 1) assert.ok(times[i].n >= times[i - 1].n - 1e-12, 'the crystal only increases while it is cold');
  const long = hold(K.newCrystals(tot, W0), 25, 86400);
  const eq25 = K.equilibriumCrystals(MOHR, tot, W0, 25);
  rel(long.nC, eq25, 0.02, 'left a day at 25 °C the crystal reaches equilibrium');
  /* Conservation: dissolved ions + crystal = what was put in; the water the crystal holds comes out of the solvent. */
  for (const s of [long, hold(K.newCrystals(tot, W0), 25, 900)]) {
    for (const { id, nu } of MOHR.ions) assert.ok(tot[id] - nu * s.nC >= -1e-12, `no ion goes negative (${id})`);
    assert.ok(K.freeWater(MOHR, W0, s.nC) > 0, 'the free water stays positive');
    near(K.freeWater(MOHR, W0, s.nC) + K.hydrateKg(MOHR) * s.nC, W0, 1e-12, 'free water + water in the crystal = all the water');
  }
  /* The crystal size: ice makes a shower of nuclei and fine crystals; a barely supersaturated solution stays clear until it is seeded, and then grows a few big ones. */
  const S35 = K.supersaturation(MOHR, tot, W0, 0, 35);
  assert.ok(S35 > 1.05 && S35 < 1.4, `at 35 °C the solution is only slightly supersaturated (S = ${S35.toFixed(2)})`);
  assert.equal(hold(K.newCrystals(tot, W0), 35, 6 * 3600).nC, 0, 'and stays clear for six hours: it is inside the metastable zone');
  const seeded = hold(K.newCrystals(tot, W0, 0, 1, true), 35, 86400);
  const cold = hold(K.newCrystals(tot, W0), 5, 86400);
  const bigMm = K.meanSizeMm(MOHR, seeded.nC, seeded.nuclei); const fineMm = K.meanSizeMm(MOHR, cold.nC, cold.nuclei);
  assert.ok(seeded.nC > 0 && bigMm > 4 * fineMm && fineMm > 0, `one seed at 35 °C grows ${bigMm.toFixed(1)} mm crystals; ice makes ${fineMm.toFixed(2)} mm`);
  near(K.meanSizeMm(MOHR, 0.02, 1000) / K.meanSizeMm(MOHR, 0.01, 1000), 2 ** (1 / 3), 1e-9, 'twice the mass on the same nuclei is 2^(1/3) the size');
  assert.equal(K.meanSizeMm(MOHR, 0, 0), 0, 'no crystals, no size');
  near(K.occlusionFraction(0.1), 0.30, 1e-12, 'fine crystals are capped at 30 % of the mass as trapped liquor');
  assert.ok(K.occlusionFraction(0.5) > K.occlusionFraction(2), 'smaller crystals trap more liquor');
  /* Warming redissolves it, and forgets the seeds. */
  const grown = hold(K.newCrystals(tot, W0), 25, 7200);
  assert.ok(grown.nC > 0 && grown.nuclei >= 1 && grown.seeded, 'there are crystals and seeds after two hours');
  const back = hold(grown, 85, 1800);
  assert.equal(back.nC, 0, 'warmed to 85 °C every crystal goes back into solution');
  assert.equal(back.nuclei, 0, 'and a clear solution has no seeds left');
  assert.equal(back.seeded, false, 'seeded is cleared too');
  const again = hold(back, 25, 7200);
  near(again.nC, grown.nC, 1e-12, 'cooled again for the same two hours it comes out exactly as it did the first time: no memory of the crystals');
  near(again.nuclei, grown.nuclei, 1e-6 * Math.max(1, grown.nuclei), 'with the same number of nuclei');
  /* A scratched rod lowers the barrier: more nuclei in the same time. */
  const barrier = (B) => { let s = K.newCrystals(tot, W0); for (let i = 0; i < 100; i += 1) s = K.stepCrystals(s, MOHR, 30, 2, { B }); return s.nuclei; };
  assert.ok(barrier(1.2) > barrier(2.2), 'a lower nucleation barrier gives more nuclei');
  ok.push('time: clear at 80 °C, S = ' + S25.toFixed(2) + ' at 25 °C, monotone and equilibrium (±2 %) after a day, ions and water conserved, a barely supersaturated solution stays clear until seeded and then grows large crystals while ice makes fine ones, size scales as m^(1/3), warming redissolves everything and clears the seeds, a lower barrier nucleates more');
}

/* ── 4 · The bath and the dish on it ──────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  let tC = 25; let t = 0;
  while (tC < T.BATH.T_BOIL - 1e-9 && t < 3600) { tC = T.stepBath(tC, true, 1); t += 1; }
  assert.ok(t > 230 && t < 320, `the 600 W plate brings 500 mL to the boil in ${t} s (about four to five minutes)`);
  near(T.stepBath(100, true, 600), 100, 1e-9, 'a boiling bath stays at 100 °C');
  let tc = 100; for (let i = 0; i < 709; i += 1) tc = T.stepBath(tc, false, 1);
  near(tc, 25 + 75 / Math.E, 1.2, 'plate off, the bath cools with τ = C/U = 709 s');
  near(T.stepBath(25, false, 3600), 25, 1e-9, 'a bath at room temperature with the plate off stays there');
  near(T.waterActivity(1, 0), 1, 1e-12, 'pure water has activity 1');
  near(T.waterActivity(1, 1), (1 / 0.018015) / (1 / 0.018015 + 0.8), 1e-12, 'one mole of particles in a kilo of water: a_w = n_w/(n_w + φn)');
  near(T.pSat(100) / 101.325, 1, 0.02, 'water boils at 100 °C (Antoine)');
  near(T.pSat(25), 3.17, 0.08, 'and has a vapour pressure of 3.17 kPa at 25 °C');
  /* A dish on the boiling bath settles about 82 °C and loses about a gram of water a minute. */
  const dish = (g, bath, minutes, roomC = 25, mol = 0.12) => {
    let liq = { tC: roomC, waterKg: g / 1000, particlesMol: mol, liquorG: g + 10, crystalG: 0 }; let lost = 0;
    for (let s = 0; s < minutes * 60; s += 1) { const r = T.stepDishOnBath(liq, bath, 1, roomC); lost += r.evapKg; liq = { ...liq, tC: r.tC, waterKg: liq.waterKg - r.evapKg }; }
    return { tC: liq.tC, lostG: lost * 1000, left: liq.waterKg * 1000 };
  };
  const ten = dish(20, 100, 10);
  assert.ok(ten.tC > 78 && ten.tC < 88, `the dish settles at ${ten.tC.toFixed(1)} °C on a bath at 100 °C`);
  assert.ok(ten.lostG > 6 && ten.lostG < 14, `it loses ${ten.lostG.toFixed(1)} g of water in ten minutes`);
  assert.ok(dish(20, 100, 3).tC < ten.tC, 'it warms steadily from room temperature');
  const cooler = dish(20, 70, 10);
  assert.ok(cooler.tC < ten.tC - 10 && cooler.lostG < 0.5 * ten.lostG, `a bath at 70 °C: the dish is ${cooler.tC.toFixed(1)} °C and loses ${cooler.lostG.toFixed(1)} g — far less`);
  const strong = dish(20, 100, 10, 25, 1.2);
  assert.ok(strong.lostG < ten.lostG, 'a stronger solution evaporates more slowly at the same temperature (Raoult)');
  const dry = dish(0.2, 100, 5);
  assert.ok(dry.left >= 0 && dry.tC <= 100.01, 'a dish cannot lose more water than it has, nor get hotter than the bath');
  assert.ok(T.stepDishOnBath({ tC: 60, waterKg: 0.02, particlesMol: 0.1, liquorG: 30, crystalG: 0 }, 25, 600).tC < 60, 'with the bath at room temperature a hot dish cools');
  near(T.readThermometer(25, 85, 6), 85 - 60 * Math.exp(-1), 1e-9, 'a thermometer bulb is 63 % of the way to the liquor after one time constant');
  near(T.relax(80, 25, T.COOLING_TAU.bench, T.COOLING_TAU.bench), 25 + 55 / Math.E, 1e-9, 'Newton cooling over one time constant');
  assert.ok(T.COOLING_TAU.slow > T.COOLING_TAU.bench && T.COOLING_TAU.bench > T.COOLING_TAU.ice, 'covered is slower than the open bench, which is slower than ice');
  assert.equal(T.COOLING_TARGET('ice', 25), 1, 'ice cools the dish towards 1 °C');
  assert.equal(T.COOLING_TARGET('bench', 27), 27, 'the bench to the room');
  ok.push(`heat: the plate boils the bath in ${t} s and holds 100 °C, cooling τ is 709 s; a dish settles at ${ten.tC.toFixed(0)} °C and loses ${ten.lostG.toFixed(1)} g in ten minutes, less on a cooler bath and less from a stronger liquor (Raoult), never above the bath or below zero water; a thermometer is 63 % of the way in one τ`);
}

/* ── 5 · Isolation: what is on the paper ──────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  near(I.cakeMoisture(0.2), 0.14, 1e-12, 'a cake of 0.2 mm crystals holds 14 % of its mass as liquor');
  assert.ok(I.cakeMoisture(0.3) > I.cakeMoisture(1) && I.cakeMoisture(1) > I.cakeMoisture(4), 'finer crystals hold more liquor');
  assert.ok(I.cakeMoisture(50) > 0.04, 'but even boulders hold a film');
  for (const s of [0.1, 0.3, 1, 3]) assert.ok(I.trappedFraction(s) >= 0 && I.trappedFraction(s) <= 0.5, `the trapped fraction at ${s} mm is a fraction`);
  assert.ok(I.trappedFraction(0.3) >= I.trappedFraction(1) && I.trappedFraction(1) > I.trappedFraction(4), 'small crystals trap more of it where no wash can reach');
  assert.equal(I.washDisplacement(0, 5), 0, 'no wash, nothing displaced');
  assert.ok(I.washDisplacement(2, 3) < I.washDisplacement(6, 3) && I.washDisplacement(6, 3) < I.washDisplacement(30, 3), 'more solvent displaces more');
  assert.ok(I.washDisplacement(1000, 3) < 0.93, 'but never all of it: some solvent channels through the cake');
  assert.ok(I.washDisplacement(5, 1) > I.washDisplacement(5, 4), 'the same wash is worth more against less liquor');
  ok.push('isolation: a 0.2 mm cake holds 14 % liquor and finer is wetter; small crystals trap more where no wash reaches; a wash displaces more as there is more of it, against less liquor, and never all');
}

console.log('\npreparations kit VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
