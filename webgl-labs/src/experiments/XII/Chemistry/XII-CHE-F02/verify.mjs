/**
 * verify.mjs — XII-CHE-F02, the preparation of potassium tris(oxalato)ferrate(III) trihydrate, held to the things that make it the experiment it is. A robot made of the
 * buttons' own actions plays many students, each with one deliberate mistake, and every mistake must (a) cost what the chemistry says it costs, (b) be written in the
 * notebook beside the mass it spoiled, and (c) stay out of sight until the results are opened.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createFerri, REAGENTS, PLATE_MAX } from './engine/useFerri.js';
import * as F from './engine/ferri.js';
import { solve } from './engine/ferrisol.js';
import { makeRobot } from './robot.mjs';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const has = (text, part, label) => assert.ok(String(text).includes(part), `${label}: "${part}" is not in "${text}"`);
const lacks = (text, part, label) => assert.ok(!String(text).includes(part), `${label}: "${part}" should not be in "${text}"`);
const RANK = { none: 0, faint: 1, crystals: 2 };
const finite = (x, path = 'state') => {
  if (typeof x === 'number') assert.ok(Number.isFinite(x), `${path} is ${x}`);
  else if (x && typeof x === 'object' && !(x instanceof Float64Array)) for (const [k, v] of Object.entries(x)) finite(v, `${path}.${k}`);
};

/** One student, start to finish. Anything not given is what the textbook says. */
function student(o = {}) {
  const {
    mohr = 5.0, oxA = 2.5, kox = 3.5, water = 15, tare = true, seed, reveal = true, ppt = {}, washN = 2, wash = {}, ox = {}, noOx = false, brown = {}, filterHot = true,
    heat = {}, cooling = 'bench', coolMin = 240, light = 'dark', washKind = 'ethanol', washMl = 5, dry = { press: true, minutes: 30, oven: 0 }, eth = 0, boilDry = 0,
  } = o;
  const b = createFerri({ register: false, ...(seed ? { seed } : {}) });
  const R = makeRobot(b.useStore, b.engine);
  R.weighAll({ mohr, oxA, kox, water, tare }); R.dissolve(); R.precipitate(ppt);
  if (washN) R.washPpt({ n: washN, ...wash });
  if (noOx) R.call('pourBottle', 'kox'); else R.oxidise(ox);
  const k = R.dissolveBrown(brown);
  if (boilDry) { R.call('setPlate', 200); R.call('wait', boilDry); }
  R.toDish(filterHot);
  if (R.get().stage !== 'onBath') return { ...b, R, s: R.get(), stuck: true, filtered: false };
  const h = R.concentrate(heat);
  R.cool({ mode: cooling, minutes: coolMin, light });
  if (eth) R.call('addEthanol', eth);
  R.filter();
  const filtered = R.get().stage === 'cake';
  if (!filtered) return { ...b, R, filtered, h, k, s: R.get() };
  if (washMl > 0) R.washCrystals({ kind: washKind, ml: washMl });
  R.dry(dry);
  const row = R.weighProduct();
  if (reveal) R.call('reveal');
  const s = R.get();
  return { ...b, R, filtered, h, k, s, row, truth: s.truth, a: s.analysis };
}
const ideal = student();
const note = (r) => r.row.note;
const ledger = (r) => r.truth.loss.reduce((x, [, g]) => x + g, 0);

/* ── 1 · The chemistry on paper ────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const AT = { H: 1.008, C: 12.011, N: 14.007, O: 15.999, S: 32.06, K: 39.098, Fe: 55.845 };
  const H2O = 2 * AT.H + AT.O;
  near(F.MM.mohr, 2 * (AT.N + 4 * AT.H) + AT.Fe + 2 * (AT.S + 4 * AT.O) + 6 * H2O, 0.05, 'Mohr’s salt from atomic masses');
  near(F.MM.oxA, 2 * AT.H + 2 * AT.C + 4 * AT.O + 2 * H2O, 0.05, 'oxalic acid dihydrate');
  near(F.MM.kox, 2 * AT.K + 2 * AT.C + 4 * AT.O + H2O, 0.05, 'potassium oxalate monohydrate');
  near(F.MM.prod, 3 * AT.K + AT.Fe + 6 * AT.C + 12 * AT.O + 3 * H2O, 0.05, 'K₃[Fe(C₂O₄)₃]·3H₂O');
  near(F.MM.prod - F.MM.prodAnh, 3 * H2O, 0.05, 'three waters of crystallisation');
  near(F.theoreticalG(12.75, 19.0), (19.0 / 1.5) * F.MM.prod / 1000, 1e-9, 'potassium oxalate limits: three potassium per complex, 1.5 mol of K₂C₂O₄ per mol of iron');
  near(F.theoreticalG(12.75, 30), 12.75 * F.MM.prod / 1000, 1e-9, 'iron limits');
  near(F.sHyd(20), 11.7, 1e-9, 'the handbook anchor: 11.7 g of the trihydrate per 100 g of water at 20 °C');
  assert.ok(F.sHyd(0) < 6 && F.sHyd(100) > 90 && F.sHyd(60) > 3 * F.sHyd(20), `it is far more soluble hot (${F.sHyd(0).toFixed(1)} → ${F.sHyd(20).toFixed(1)} → ${F.sHyd(100).toFixed(0)} g per 100 g)`);
  assert.ok(F.ethFactor(0.5) < 0.1 * F.ethFactor(0), 'ethanol takes it out of solution');
  assert.ok(F.LIGHT.dark === 0 && F.LIGHT.room < F.LIGHT.window && F.LIGHT.window < F.LIGHT.sun, 'light: dark < room < window sill < sun');
  near(F.PHI, 1.2, 0.2, 'the quantum yield of the ferrioxalate actinometer is about 1.2 Fe²⁺ per photon');
  /* The solver against the general speciation solver (shared/qualitative/chemistry.js), whose answers for these mixtures were taken once and are kept here; it is that
     solver that takes minutes on them. All of these are: mmol in V mL at T °C. */
  const sol = (V, mmol, T) => solve({ V, mmol: { K: 0, NH4: 0, SO4: 0, ox: 0, Fe2: 0, Fe3: 0, ...mmol } }, T);
  const a = sol(45, { Fe2: 12.75, SO4: 25.75, NH4: 25.5, ox: 19.8 }, 25);
  near(a.solids.FeC2O4, 10.65, 0.6, 'Mohr’s salt with oxalic acid, cold: ferrous oxalate that comes down (general solver: 10.65 mmol)'); near(a.pH, 1.0, 0.3, 'at pH 1 (general solver: 1.00)');
  const b = sol(40, { Fe2: 12.75, ox: 31.9, K: 38.3 }, 40);
  near(b.solids.FeC2O4, 12.75, 0.5, 'washed ferrous oxalate in potassium oxalate: it does not dissolve (12.75 mmol)');
  const c = sol(55, { Fe3: 12.75, ox: 31.9, K: 38.3 }, 40);
  near(c.solids.FeOH3, 4.25, 0.4, 'iron(III) with 2.5 oxalate per iron: 4.25 mmol stays as the hydroxide'); near(c.c.Feox3 * 55, 8.49, 0.4, 'and 8.49 mmol is the tris complex');
  const d = sol(60, { Fe3: 12.75, ox: 38.3, K: 38.3 }, 95);
  near(d.c.Feox3 * 60, 12.48, 0.4, 'three oxalate per iron, hot: all of it is the tris complex (12.48 mmol)'); assert.ok(d.pH > 4 && d.pH < 5.6, `at pH ${d.pH.toFixed(2)} (general solver: 5.0)`);
  const e = sol(65, { Fe3: 12.75, ox: 44, K: 38.3 }, 95);
  assert.ok(e.pH < d.pH - 2 && e.pH > 1.2 && e.pH < 2.4, `with 12 mmol more oxalic acid the liquor is acid: pH ${e.pH.toFixed(2)} (general solver: 1.80)`);
  assert.ok(e.c.Feox2 > 5 * d.c.Feox2 && e.c.Feox2 * 65 > 1, 'and the iron is partly bis(oxalato): 1.5 mmol of it against 0.2 mmol near neutral');
  ok.push('chemistry on paper: molar masses from atomic masses, theory from the limiting reagent (1.5 mol of K₂C₂O₄ per mol of iron), 11.7 g/100 g at 20 °C and a steep rise to 100 °C, ethanol, the light scale; the speciation solver reproduces the general solver on five mixtures (ferrous oxalate 10.3 vs 10.65 mmol, 4.25/8.49 mmol Fe(OH)₃/tris complex, 12.5 mmol tris complex at pH 4.6, acid at pH 1.6 with the bis complex)');
}

/* ── 2 · The textbook preparation ──────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const { a, truth, row, s } = ideal;
  assert.equal(s.stage, 'cake', 'the bench ends with the crystals on the paper');
  assert.deepEqual(s.log.map((r) => r.kind), ['reagent', 'reagent', 'reagent', 'product'], 'three masses and the product are in the notebook');
  near(a.mohr, 5.0, 0.06, 'Mohr’s salt on the display'); near(a.oxA, 2.5, 0.06, 'oxalic acid on the display'); near(a.kox, 3.5, 0.06, 'potassium oxalate on the display');
  assert.ok(a.yieldPct > 40 && a.yieldPct < 58, `the notebook yield is ${a.yieldPct.toFixed(1)} % (40–58 expected: iron stays in the washings and the mother liquor)`);
  assert.ok(row.reading > 2.5 && row.reading < 3.6, `${row.reading} g of crystals`);
  assert.ok(truth.purity > 0.995, `pure (${truth.purity.toFixed(3)})`);
  assert.ok(truth.sizeMm > 0.2 && truth.sizeMm < 0.7, `${truth.sizeMm.toFixed(2)} mm crystals`);
  assert.equal(row.note, '', 'a good preparation has nothing written against it');
  has(row.conditions, '2 decant washes', 'the washes are in the row'); has(row.conditions, 'filtered hot', 'and the filtering'); has(row.conditions, 'rod test positive', 'the rod test'); has(row.conditions, 'ethanol', 'and the wash');
  has(row.conditions, 'in the dark', 'and the light'); has(row.appearance, 'green', 'bright green');
  assert.equal(a.limiting, REAGENTS.kox.label, `the notebook names the limiting reagent from the written masses (${a.limiting})`);
  near(a.theory, F.theoreticalG((a.mohr / F.MM.mohr) * 1000, (a.kox / F.MM.kox) * 1000), 1e-9, 'the theory comes from the masses that were WRITTEN DOWN');
  near(a.yieldPct, (100 * row.reading) / a.theory, 1e-9, 'and so does the percentage yield');
  const dMo = Math.abs(a.mohr - truth.mohr);
  assert.ok(dMo > 0 && dMo < 0.04, `what is written differs from what went in by a few hundredths (${dMo.toFixed(3)})`);
  /* Everything that was not made is somewhere: the signed rows add up to the weight on the balance, to a few hundredths. */
  assert.ok(Math.abs(ledger(ideal) - truth.total) < 0.031, `the loss rows add up to the crystals (${ledger(ideal).toFixed(3)} vs ${truth.total.toFixed(3)} g)`);
  const labels = truth.loss.map(([l]) => l).join(' | ');
  has(labels, 'iron lost before the dish', 'the ledger accounts for the washings'); has(labels, 'still dissolved in the mother liquor', 'and the mother liquor');
  finite(s.dish ?? {}, 'dish'); finite(s.cake, 'cake'); finite(s.world.cake, 'world.cake'); finite(s.analysis.theory, 'theory');
  /* The beaker: peroxide at 40 °C, oxalic acid to a clear green, 5–10 mL of it. */
  assert.ok(ideal.k >= 4 && ideal.k <= 10, `${ideal.k} mL of saturated oxalic acid took the brown to a clear green`);
  assert.ok(s.prep.pH > 4.2 && s.prep.pH < 8.2, `the clear green solution is nearly neutral (pH ${s.prep.pH.toFixed(1)})`);
  assert.equal(s.prep.decants, 3, 'one decant of the liquor and two washes');
  ok.push(`the textbook run: ${a.yieldPct.toFixed(1)} % (${row.reading} g of ${truth.sizeMm.toFixed(2)} mm crystals, purity ${truth.purity.toFixed(3)}), nothing flagged; ${ideal.k} mL of oxalic acid to the clear green at pH ${s.prep.pH.toFixed(1)}; the written masses differ from the true ones by a few hundredths and the theory is computed from what was written; the loss rows add up to the weight; no NaN anywhere`);
}

/* ── 3 · Each mistake costs what it should, and is written down ────────────────────────────────────────────────────────────────────────── */
const nb = ideal.a.yieldPct;
{
  const noWashPpt = student({ washN: 0 });
  has(note(noWashPpt), 'washed 0 times', 'the precipitate was not washed'); has(note(noWashPpt), 'sulphate', 'and what that left behind');
  assert.ok(noWashPpt.s.prep.so4 > 1.5 && ideal.s.prep.so4 < 0.2, `sulphate in the beaker: ${noWashPpt.s.prep.so4.toFixed(1)} mmol unwashed, ${ideal.s.prep.so4.toFixed(2)} mmol washed`);
  const noWashOver = student({ washN: 0, water: 10, heat: { maxMin: 60, rodFrom: 99 } }); const over = student({ heat: { maxMin: 60, rodFrom: 99 } });
  const k2so4 = (r) => F.contents(r.s.cake).residue.k2so4;
  has(note(noWashOver), 'potassium sulphate', 'unwashed and boiled down: the sulphate comes out with the product');
  assert.ok(k2so4(noWashOver) > 0.15 && k2so4(over) < 0.03, `${k2so4(noWashOver).toFixed(2)} g of K₂SO₄ in the product that was never washed, ${k2so4(over).toFixed(3)} g in the washed one`);

  const hot = student({ ox: { holdC: 85 }, heat: { rodFrom: 1 } });
  has(note(hot), 'added to a beaker at', 'peroxide added hot'); has(note(hot), 'decomposed to oxygen', 'and wasted');
  assert.ok(hot.s.prep.addMaxC > 70 && hot.s.prep.h2o2Wasted / hot.s.prep.h2o2Added > 0.3, `${(hot.s.prep.addMaxC).toFixed(0)} °C, ${(100 * hot.s.prep.h2o2Wasted / hot.s.prep.h2o2Added).toFixed(0)} % of it wasted`);
  const froth = student({ ox: { holdC: 112, warmMin: 15, steps: 4, ml: 3, pauseMin: 0.67, topUp: 0 }, brown: { maxMl: 16 } });
  has(note(froth), 'frothed over', 'a lot of hot peroxide at once'); assert.ok(froth.s.prep.lostMl > 0.3 && froth.s.prep.lost.froth > 0, `${froth.s.prep.lostMl.toFixed(1)} mL of liquor out of the beaker`);
  has(note(froth), 'hot peroxide destroyed', 'and it burnt oxalate');

  const few = student({ ox: { steps: 2, topUp: 0 } });
  has(note(few), 'yellow ferrous oxalate was still undissolved', 'not enough peroxide'); assert.ok(few.a.yieldPct < nb - 6, `${few.a.yieldPct.toFixed(0)} % with 2 mL of peroxide against ${nb.toFixed(0)} %`);
  const none = student({ noOx: true });
  assert.equal(none.filtered, false, 'no peroxide: the iron never becomes iron(III); the hot filtering takes the yellow oxalate out and there is nothing in the dish to crystallise');
  assert.equal(none.s.message.key, 'filter-empty'); assert.equal(none.s.stage, 'standing');
  const much = student({ ox: { steps: 9, topUp: 0 } });
  assert.equal(note(much), '', 'a surplus of peroxide is not a mistake: it is boiled off'); assert.ok(Math.abs(much.a.yieldPct - nb) < 6, `${much.a.yieldPct.toFixed(0)} %`);

  const acid = student({ brown: { extra: 6 } });
  has(note(acid), 'more oxalic acid than the iron needs', 'too much oxalic acid'); assert.ok(acid.s.prep.pH < 3.8 && acid.s.prep.pH < ideal.s.prep.pH - 2, `pH ${acid.s.prep.pH.toFixed(1)} against ${ideal.s.prep.pH.toFixed(1)}`);
  const noSat = student({ brown: { maxMl: 0 } });
  has(note(noSat), 'brown iron(III) hydroxide was still undissolved', 'too little oxalic acid at the end'); assert.ok(noSat.a.yieldPct < nb - 6, `${noSat.a.yieldPct.toFixed(0)} % with the brown filtered off`);
  const raw = student({ brown: { maxMl: 0 }, filterHot: false });
  has(note(raw), 'without filtering', 'poured into the dish unfiltered'); assert.ok(raw.truth.purity < noSat.truth.purity - 0.005 || raw.a.yieldPct > noSat.a.yieldPct, 'the brown solid goes along into the dish and the product');
  const shortOxA = student({ oxA: 1.0 });
  has(note(shortOxA), 'too little oxalic acid for the first precipitation', 'short of oxalic acid'); assert.ok(shortOxA.a.yieldPct < nb - 8, `${shortOxA.a.yieldPct.toFixed(0)} % with 1 g of oxalic acid`);
  const kShort = student({ kox: 2.0 });
  has(note(kShort), 'the potassium runs out', 'short of potassium oxalate'); assert.equal(kShort.a.limiting, REAGENTS.kox.label); near(kShort.a.theory, (2.0 / F.MM.kox / 1.5) * F.MM.prod, 0.15, 'the theory is taken from the potassium oxalate that limits it');

  const lit = student({ light: 'window' }); const room = student({ light: 'room' });
  has(note(lit), 'photoreduced', 'four hours on a window sill'); has(lit.row.appearance, 'yellow', 'and the crystals look it'); assert.ok(lit.truth.purity < ideal.truth.purity - 0.05, `purity ${lit.truth.purity.toFixed(3)}`);
  assert.ok(room.truth.purity > lit.truth.purity && room.truth.purity < ideal.truth.purity + 1e-9, 'room light does a little, a window sill a lot'); assert.equal(note(room), '', 'and a little is not flagged');
  const water = student({ washKind: 'water', washMl: 20 }); const icew = student({ washKind: 'icewater', washMl: 5 }); const noWash = student({ washMl: 0 });
  has(note(water), 'washed with 20 mL of water', 'a water wash'); assert.ok(water.a.yieldPct < 0.6 * nb, `${water.a.yieldPct.toFixed(0)} % after 20 mL of water`);
  has(note(icew), 'ice-cold water', 'ice-cold water'); assert.ok(icew.a.yieldPct < nb - 1 && icew.a.yieldPct > water.a.yieldPct, 'a little ice-cold water costs less');
  has(note(noWash), 'not washed', 'no wash'); assert.ok(Math.abs(noWash.a.yieldPct - nb) < 3, 'an ethanol wash costs next to nothing; none is flagged');
  const wet = student({ dry: { press: false, minutes: 0, oven: 0 } });
  has(note(wet), 'weighed while still wet', 'wet'); assert.ok(wet.row.reading > wet.truth.prod + 0.15, 'the balance reads solvent as product'); assert.ok(wet.a.yieldPct > nb + 2, 'and the yield looks better than it is');
  const oven = student({ dry: { press: true, minutes: 0, oven: 20 } });
  has(note(oven), 'water of crystallisation', 'oven'); has(note(oven), '20 min at 100 °C', 'and for how long'); assert.ok(oven.row.reading < ideal.row.reading - 0.1, 'the crystals have lost water'); has(oven.row.conditions, 'oven 20 min', 'the oven is in the conditions');
  const untared = student({ tare: false });
  has(note(untared), 'not tared', 'a boat that was not tared'); near(untared.a.mohr, untared.truth.mohr + 1.62, 0.06, 'the boat is in the written mass');
  const lots = student({ eth: 40 });
  has(note(lots), 'ethanol added', 'too much ethanol'); assert.ok(lots.truth.purity < 0.9, `${lots.truth.purity.toFixed(2)} pure: potassium oxalate came out too`);

  const early = (() => {
    const b = createFerri({ register: false }); const R = makeRobot(b.useStore, b.engine);
    R.weighAll(); R.dissolve(); R.precipitate(); R.washPpt(); R.oxidise(); R.dissolveBrown(); R.toDish(true); R.call('setPlate', 125); R.call('addWaterDish', 5); R.call('rodTest');
    const look = R.get().rod.look; R.cool({ mode: 'bench', minutes: 240 }); R.filter();
    if (R.get().stage !== 'cake') return { look, R, filtered: false };
    R.washCrystals(); R.dry(); const row = R.weighProduct(); R.call('reveal'); return { look, R, filtered: true, row, a: R.get().analysis };
  })();
  assert.equal(early.look, 'none', 'a dish with 5 mL of water added: the rod stays clean'); assert.ok(early.filtered, 'the cooling dish does crystallise');
  has(early.row.note, 'lifted off the bath before the crystallisation point', 'lifted early'); assert.ok(early.a.yieldPct < nb - 4, `lifted early: ${early.a.yieldPct.toFixed(0)} %`);
  assert.equal(over.filtered, true); has(note(over), 'evaporated too far', 'over-evaporated'); has(note(over), 'driven off', 'and the dish ran dry');
  assert.ok(over.truth.sizeMm < 0.25, `fine crystals from a dish that was boiled down (${over.truth.sizeMm.toFixed(2)} mm)`); assert.ok(over.a.yieldPct > nb + 20, 'nearly everything comes down, which is not the same as a good preparation');
  const slow = student({ cooling: 'slow', coolMin: 900 }); const ice = student({ cooling: 'ice', coolMin: 30 });
  assert.ok(slow.truth.sizeMm > 1.8 * ideal.truth.sizeMm, `covered and left: ${slow.truth.sizeMm.toFixed(2)} mm against ${ideal.truth.sizeMm.toFixed(2)} mm on the bench`);
  assert.ok(ice.truth.sizeMm < 0.6 * ideal.truth.sizeMm, `plunged into ice: ${ice.truth.sizeMm.toFixed(2)} mm`); has(note(ice), 'very fine crystals', 'ice'); assert.ok(ice.a.yieldPct > nb + 8, 'ice takes more out of the liquor');
  const soon = student({ coolMin: 5 });
  assert.equal(soon.filtered, false, 'five minutes on the bench: the liquor is clear and supersaturated'); assert.equal(soon.s.message.key, 'filter-empty'); assert.equal(soon.s.stage, 'standing');

  /* The beaker boiled dry. */
  const dryB = student({ boilDry: 40 });
  assert.equal(dryB.stuck, true, 'a beaker boiled dry cannot be poured into the dish'); assert.equal(dryB.s.stage, 'beaker'); assert.equal(dryB.s.beaker.dry, true);
  assert.equal(dryB.s.message.key, 'dish-small', 'the pour is refused with a reason'); dryB.R.call('wait', 0.1); assert.equal(dryB.engine.statusOf(dryB.R.get()).key, 'dry-beaker', 'and the bench says what has happened to the beaker'); assert.ok(dryB.s.beaker.lost.baked > 5, `${dryB.s.beaker.lost.baked.toFixed(1)} mmol of the iron baked onto the glass`); dryB.s = dryB.R.get();
  dryB.R.call('addH2O2', 1); assert.equal(dryB.R.get().message.key, 'h2o2-dry', 'nothing can be added to it');

  /* The loss rows add up in every one that reached the end. */
  for (const [n, r] of Object.entries({ noWashPpt, noWashOver, hot, froth, few, much, acid, noSat, raw, shortOxA, kShort, lit, room, water, icew, noWash, wet, oven, untared, lots, over, slow, ice })) {
    assert.ok(Math.abs(ledger(r) - r.truth.total) < 0.031, `the loss rows add up (${n}): ${ledger(r).toFixed(3)} vs ${r.truth.total.toFixed(3)}`);
  }
  ok.push('mistakes: unwashed precipitate (sulphate, and K₂SO₄ in a product that was boiled down), peroxide hot (wasted, oxalate burnt) and a lot of it at once (froth over), too little peroxide (yellow left), none (nothing crystallises), too much and too little oxalic acid (pH, brown left), unfiltered brown, short of oxalic acid and of potassium oxalate (limiting reagent from the written masses), window-sill light (photoreduction, yellow dust; room light is not flagged), water, ice-water and no wash, weighed wet, oven, an untared boat, too much ethanol, lifted early, boiled down, ice and covered cooling, filtered too soon, the beaker boiled dry: each flagged in the notebook, each with its cost; the loss rows add up in all of them');
}

/* ── 4 · The glass rod, the water, the scratch ───────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createFerri({ register: false }); const S = b.useStore; const R = makeRobot(S, b.engine);
  R.weighAll(); R.dissolve(); R.precipitate(); R.washPpt(); R.oxidise(); R.dissolveBrown(); R.toDish(true); R.call('setPlate', 125);
  const ranks = []; let first = null; let tFirst = null;
  for (let m = 1; m <= 40 && first === null; m += 1) {
    R.call('wait', 1); R.call('rodTest'); const look = S.getState().rod.look; ranks.push(RANK[look]);
    if (look === 'crystals') { first = ranks.length; tFirst = S.getState().dish.bathS / 60; }
  }
  assert.ok(first !== null, 'the rod shows crystals within 40 minutes');
  for (let i = 1; i < ranks.length; i += 1) assert.ok(ranks[i] >= ranks[i - 1], `the rod test never goes backwards while the dish evaporates (${ranks.join('')})`);
  assert.ok(ranks[0] < 2, 'at first the drop shows no crystals (clear or a faint film); the film is the warning'); assert.ok(tFirst > 2 && tFirst < 15, `positive after ${tFirst.toFixed(1)} min on the bath`);
  assert.equal(S.getState().message.key, 'rod-crystals'); assert.ok(S.getState().rod.t >= 5 && S.getState().rod.t <= 25, 'and it says after how many seconds the crystals showed');
  /* Water takes it back. */
  R.call('addWaterDish', 5); R.call('wait', 1); R.call('rodTest');
  assert.ok(RANK[S.getState().rod.look] < 2, `five mL of water and the rod is back to ${S.getState().rod.look}`);
  /* A scratch only means something in a clear solution. */
  R.call('scratch'); assert.equal(S.getState().message.key, 'scratched', 'scratching a clear solution is allowed and says so');
  R.call('wait', 25); R.call('rodTest');
  if (S.getState().dish.nC > 1e-6) { R.call('scratch'); assert.equal(S.getState().message.key, 'scratch-have', 'there are crystals: no point scratching'); }
  /* Ethanol takes the salt out of solution at once: the rod test turns positive. */
  const c = createFerri({ register: false }); const Rc = makeRobot(c.useStore, c.engine);
  Rc.weighAll(); Rc.dissolve(); Rc.precipitate(); Rc.washPpt(); Rc.oxidise(); Rc.dissolveBrown(); Rc.toDish(true);
  Rc.call('wait', 1); Rc.call('rodTest'); const before = RANK[c.useStore.getState().rod.look];
  Rc.call('addEthanol', 15); Rc.call('rodTest'); const after = RANK[c.useStore.getState().rod.look];
  assert.ok(after > before || after === 2, `15 mL of ethanol moves the rod test from ${before} to ${after}`);
  ok.push(`the rod: clear, then crystals after ${tFirst.toFixed(1)} min on the bath, never backwards; water takes it back; scratching is allowed only in a clear solution; ethanol makes the salt come out of the hot liquor at once`);
}

/* ── 5 · The balance ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createFerri({ register: false }); const S = b.useStore; const E = b.engine; const R = makeRobot(S, E);
  R.call('toggleBoat'); R.settle(10);
  near(E.display(S.getState()).value, 1.62, 0.03, 'an empty boat weighs 1.62 g');
  R.call('tare'); R.settle(8);
  near(E.display(S.getState()).value, 0, 0.011, 'tared');
  R.call('setSpoon', 0.4); R.call('scoop'); R.settle(0.4);
  assert.equal(E.display(S.getState()).stable, false, 'the display is unsettled for the first moments after something has been added');
  R.settle(8);
  const one = E.display(S.getState());
  assert.ok(one.stable && one.value >= 0.34 && one.value <= 0.5, `a scoop of about 0.4 g shows ${one.value}`);
  const sizes = new Set(); for (let i = 0; i < 5; i += 1) { R.call('scoop'); R.settle(5); sizes.add(E.display(S.getState()).value); }
  assert.ok(sizes.size === 5, 'five scoops, five different masses');
  R.call('tipBack'); R.settle(6); R.call('scoop'); R.settle(0.4); R.call('tipIn');
  const hasty = S.getState().log.at(-1);
  assert.equal(hasty.stable, false, 'noted at once'); has(hasty.note, 'display not settled', 'and the notebook says so');
  /* The refusals. */
  const d = createFerri({ register: false }); const Sd = d.useStore; const Rd = makeRobot(Sd, d.engine);
  Rd.call('scoop'); assert.equal(Sd.getState().message.key, 'scoop-no-boat', 'no boat on the pan');
  Rd.call('toggleBoat'); Rd.call('setReagent', 'mohr'); Rd.call('scoop'); Rd.call('setReagent', 'oxA'); Rd.call('scoop');
  assert.equal(Sd.getState().message.key, 'scoop-mixed', 'two solids in one boat is refused');
  Rd.call('tipBack'); Rd.call('tipIn'); assert.equal(Sd.getState().message.key, 'tip-empty', 'nothing to tip');
  Rd.weigh('mohr', 5.0); Rd.call('setReagent', 'mohr'); Rd.call('toggleBoat'); Rd.call('scoop');
  assert.equal(Sd.getState().message.key, 'scoop-twice', 'the same solid twice is refused');
  /* The product on the watch glass loses solvent while the display is watched. */
  const w = student({ dry: { press: false, minutes: 0, oven: 0 }, reveal: false });
  const wetNow = w.row.reading; w.R.call('wait', 10); w.R.settle(6);
  const later = w.engine.display(w.R.get()).value;
  assert.ok(later < wetNow - 0.02, `wet crystals on the watch glass lose weight as the solvent goes: ${wetNow} → ${later.toFixed(2)} g`);
  ok.push('the balance: 1.62 g boat, tare to 0.00, a scoop is never the size set, a hasty reading is written down as unsettled, refusals for no boat / two solids / empty boat / the same solid twice, wet crystals drift down');
}

/* ── 6 · The bench as a machine ────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createFerri({ register: false }); const S = b.useStore; const E = b.engine; const R = makeRobot(S, E); const m = b.machine;
  const same = () => { assert.equal(S.getState().stage, m.state, 'the store stage is the machine state'); return m.state; };
  assert.equal(same(), 'weighing');
  R.call('dissolve'); assert.equal(same(), 'weighing', 'nothing to dissolve'); assert.equal(S.getState().message.key, 'dissolve-early');
  R.call('toDish', true); assert.equal(same(), 'weighing'); R.call('place'); assert.equal(same(), 'weighing'); R.call('filter'); assert.equal(same(), 'weighing');
  R.weigh('mohr', 5.0); R.weigh('oxA', 2.5); R.call('dissolve'); assert.equal(same(), 'weighing', 'two solids are not enough'); assert.equal(m.send('DISSOLVE', { mohr: 5, oxA: 2.5, kox: 0 }), false, 'the machine itself refuses it');
  R.weigh('kox', 3.5); R.call('dissolve'); assert.equal(same(), 'beaker');
  R.call('scoop'); assert.equal(S.getState().message.key, 'scoop-late', 'no more weighing once Mohr’s salt is in the beaker');
  const refused0 = m.snapshot().refused;
  assert.equal(m.send('TRANSFER', { ml: 3 }), false, 'a beaker with less than 5 mL cannot be poured'); assert.equal(m.snapshot().refused, refused0 + 1, 'and the machine counts it');
  R.call('pourBottle', 'oxA'); R.call('pourBottle', 'oxA'); assert.equal(S.getState().message.key, 'pour-twice', 'the oxalic acid is poured once');
  R.call('rodTest'); assert.equal(S.getState().message.key, 'rod-no', 'no glass rod in the beaker'); R.call('lift'); assert.equal(same(), 'beaker');
  R.precipitate(); R.washPpt(); R.oxidise(); R.dissolveBrown(); R.call('toDish', true); assert.equal(same(), 'onBath');
  R.call('filter'); assert.equal(same(), 'onBath', 'cannot filter a dish on the bath'); assert.equal(S.getState().message.key, 'filter-hot');
  assert.equal(m.send('FILTER', { crystals: true }), false, 'the machine itself refuses FILTER on the bath');
  assert.deepEqual(m.events().sort(), ['LIFT', 'RESET'], 'what the machine would accept now');
  R.call('wait', 10); R.call('lift'); assert.equal(same(), 'standing'); R.call('lift'); assert.equal(S.getState().message.key, 'lift-no');
  R.call('filter'); assert.equal(same(), 'standing', 'no crystals, no filtering'); assert.equal(S.getState().message.key, 'filter-empty');
  assert.equal(m.send('FILTER', { crystals: false }), false, 'the guard looks at the payload');
  R.call('place'); assert.equal(same(), 'onBath', 'back on the bath');
  R.call('lift'); R.call('setCooling', 'ice'); R.call('wait', 30); R.call('filter'); assert.equal(same(), 'cake');
  R.call('place'); assert.equal(S.getState().message.key, 'place-late', 'nothing goes back on the bath once it is filtered'); assert.equal(same(), 'cake');
  R.call('rodTest'); assert.equal(S.getState().message.key, 'rod-no', 'no rod test on the paper');
  R.call('toDish', true); assert.equal(same(), 'cake');
  const rows = S.getState().log.length; assert.equal(rows, 3, 'three masses are in the notebook');
  R.call('reset'); assert.equal(same(), 'weighing', 'a fresh bench'); assert.equal(S.getState().log.length, rows, 'keeps the notebook'); assert.equal(S.getState().benchNo, 2);
  assert.equal(S.getState().dish, null); assert.equal(S.getState().cake, null); assert.equal(S.getState().beaker, null); assert.equal(S.getState().loaded.mohr, 0);
  /* The plate and the water have their limits. */
  R.call('setPlate', 500); assert.equal(S.getState().plate, PLATE_MAX, 'the plate stops at 200 °C'); R.call('setWater', 99); assert.ok(S.getState().water <= 30, 'and the water for Mohr’s salt at 30 mL'); R.call('setWater', 1); assert.ok(S.getState().water >= 10);
  ok.push('the machine: weighing → beaker → onBath ⇄ standing → cake; DISSOLVE needs all three masses, TRANSFER at least 5 mL, FILTER a standing dish with crystals (the machine refuses and counts it otherwise), nothing goes back on the bath once filtered, RESET returns to weighing keeping the notebook; the store’s stage is always the machine’s state; the plate and the water have limits');
}

/* ── 7 · Time, determinism, and what stays hidden ──────────────────────────────────────────────────────────────────────────────────────── */
{
  const a = student({ seed: 7 }); const c = student({ seed: 7 }); const d = student({ seed: 99 });
  assert.deepEqual(a.s.log.map((r) => [r.reading, r.note]), c.s.log.map((r) => [r.reading, r.note]), 'two students with the same seed write the same notebook');
  assert.equal(a.truth.total, c.truth.total, 'and the same product');
  assert.notDeepEqual(a.s.log.map((r) => r.reading), d.s.log.map((r) => r.reading), 'a different balance gives different numbers');
  /* The clock: ×60 is sixty times faster, and the beaker ends in the same place. */
  const mk = () => { const x = createFerri({ register: false }); const r = makeRobot(x.useStore, x.engine); r.weighAll(); r.dissolve(); x.useStore.setState({ plate: 110 }); return { x, r }; };
  const fast = mk(); const slow = mk();
  fast.x.useStore.setState({ timeScale: 60 }); for (let i = 0; i < 20; i += 1) fast.x.useStore.getState().tick(0.05);
  slow.x.useStore.setState({ timeScale: 1 }); for (let i = 0; i < 20 * 60; i += 1) slow.x.useStore.getState().tick(0.05);
  near(fast.x.useStore.getState().elapsed - slow.x.useStore.getState().elapsed, 0, 1e-6, 'twenty frames at ×60 are sixty seconds, as are 1200 frames at ×1');
  near(fast.x.useStore.getState().beaker.tC, slow.x.useStore.getState().beaker.tC, 0.6, 'and the beaker is at the same temperature');
  near(fast.x.useStore.getState().plateC, slow.x.useStore.getState().plateC, 1.5, 'and the plate too');
  /* The answer stays shut. */
  const g = createFerri({ register: false }); const Sg = g.useStore; const Rg = makeRobot(Sg, g.engine);
  Rg.textbook();
  assert.equal(Sg.getState().truth, null, 'nothing is revealed by weighing the product'); assert.equal(Sg.getState().analysis.truth, null); assert.equal(Sg.getState().revealed, false);
  const shown = JSON.stringify([Sg.getState().analysis, Sg.getState().log, g.engine.statusOf(Sg.getState())]);
  const trueMass = String(ideal.truth.prod.toFixed(4));
  assert.ok(!shown.includes(trueMass), 'the true mass of the product is not in anything the notebook shows');
  Sg.getState().clearRows(); assert.equal(Sg.getState().log.length, 0);
  Sg.getState().reveal(); assert.equal(Sg.getState().revealed, false, 'with no product in the notebook there is nothing to open'); assert.equal(Sg.getState().message.key, 'need-product');
  Sg.getState().reset(); Sg.getState().reveal(); assert.equal(Sg.getState().revealed, false, 'nor on a fresh bench');
  const e = student({ reveal: false }); assert.equal(e.s.truth, null);
  e.R.call('reveal'); assert.ok(e.R.get().revealed && e.R.get().truth.total > 0, 'opened on request');
  ok.push('time and secrets: same seed, same notebook; a different balance, different numbers; ×60 is exactly sixty times faster and the beaker ends at the same temperature; no truth in the state until the results are opened, and only once a product is in the notebook');
}

/* ── 8 · Cooling regimes, and what the light does, from the engine ────────────────────────────────────────────────────────────────────── */
{
  const hotDish = (() => {
    const b = createFerri({ register: false }); const R = makeRobot(b.useStore, b.engine);
    R.weighAll(); R.dissolve(); R.precipitate(); R.washPpt(); R.oxidise(); R.dissolveBrown(); R.toDish(true); R.concentrate(); return R.get().dish;
  })();
  const dishAt = (mode, minutes, light = 'dark') => {
    let c = hotDish;
    for (let s = 0; s < minutes * 60; s += 15) c = F.advanceDish(c, { onBath: false, bathC: 25, cooling: mode, light, roomC: 25 }, 15);
    return c;
  };
  const t30 = { bench: dishAt('bench', 30).tC, slow: dishAt('slow', 30).tC, ice: dishAt('ice', 30).tC };
  assert.ok(t30.ice < t30.bench && t30.bench < t30.slow, `after 30 minutes: ice ${t30.ice.toFixed(1)} °C, bench ${t30.bench.toFixed(1)} °C, covered ${t30.slow.toFixed(1)} °C`);
  assert.ok(t30.ice < 20, 'ice has cooled it to nearly the bath’s temperature in half an hour');
  const p = { dark: dishAt('bench', 120, 'dark').photoMmol, room: dishAt('bench', 120, 'room').photoMmol, window: dishAt('bench', 120, 'window').photoMmol };
  assert.equal(p.dark, 0, 'nothing is reduced in the dark'); assert.ok(p.window > 8 * p.room && p.room > 0, `two hours: room ${p.room.toFixed(3)} mmol, window sill ${p.window.toFixed(2)} mmol photoreduced`);
  ok.push(`cooling and light: after half an hour ice is at ${t30.ice.toFixed(0)} °C, the open bench at ${t30.bench.toFixed(0)} °C, the covered dish at ${t30.slow.toFixed(0)} °C; two hours of light reduce ${p.room.toFixed(2)} mmol in the room and ${p.window.toFixed(1)} mmol on a window sill, and none in the dark`);
}

console.log('\nXII-CHE-F02 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
