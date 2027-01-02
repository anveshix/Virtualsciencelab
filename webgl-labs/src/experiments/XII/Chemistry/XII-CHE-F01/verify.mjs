/**
 * verify.mjs — XII-CHE-F01, the preparation of Mohr's salt, held to the things that make it the experiment it is. A robot made of the buttons' own
 * actions plays many students, each with one deliberate mistake, and every mistake must (a) cost what the chemistry says it costs, (b) be written in the
 * notebook beside the mass it spoiled, and (c) stay out of sight until the results are opened.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { createMohr, REAGENTS } from './engine/useMohr.js';
import * as M from './engine/mohr.js';
import { makeRobot } from './robot.mjs';

const ok = [];
const near = (got, want, tol, label) => assert.ok(Math.abs(got - want) <= tol, `${label}: got ${got}, wanted ${want} ± ${tol}`);
const has = (text, part, label) => assert.ok(String(text).includes(part), `${label}: "${part}" is not in "${text}"`);
const lacks = (text, part, label) => assert.ok(!String(text).includes(part), `${label}: "${part}" should not be in "${text}"`);
const RANK = { none: 0, faint: 1, crystals: 2 };

/** One student, start to finish. Anything not given is what the textbook says. */
function student(o = {}) {
  const {
    fe = 7.0, as = 3.5, water = 20, drops = 5, heat = 'rod', cooling = 'bench', coolMin = 240, wash = { kind: 'ethanol', ml: 5 },
    dry = { press: true, minutes: 30, oven: 0 }, tare = true, seed, reveal = true,
  } = o;
  const b = createMohr({ register: false, ...(seed ? { seed } : {}) });
  const R = makeRobot(b.useStore, b.engine);
  R.weigh('fe7', fe, { tare }); R.weigh('as', as, { tare });
  R.prepare({ water, drops });
  const h = heat === 'rod' ? R.heatToRod() : (R.heatFor(heat), null);
  R.cool({ mode: cooling, minutes: coolMin });
  R.filter();
  const filtered = R.get().stage === 'cake';
  if (!filtered) return { ...b, R, filtered, h, s: R.get() };
  if (wash) R.wash(wash);
  R.dry(dry);
  const row = R.weighProduct();
  if (reveal) R.call('reveal');
  const s = R.get();
  return { ...b, R, filtered, h, s, row, truth: s.truth, a: s.analysis };
}
const ideal = student();
const note = (r) => r.row.note;

/* ── 1 · The chemistry on paper ────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  near(M.MM.fe7, 55.845 + 32.06 + 4 * 15.999 + 7 * 18.015, 0.02, 'FeSO₄·7H₂O from atomic masses');
  near(M.MM.as, 2 * 14.007 + 8 * 1.008 + 32.06 + 4 * 15.999, 0.02, '(NH₄)₂SO₄ from atomic masses');
  near(M.MM.mohr, M.MM.fe7 + M.MM.as - 18.015, 0.02, 'Mohr’s salt is FeSO₄·7H₂O + (NH₄)₂SO₄ − H₂O');
  near(M.theoreticalG(0.025, 0.025), 0.025 * M.MM.mohr, 1e-9, 'one mole of each gives one mole');
  near(M.theoreticalG(0.025, 0.03), 0.025 * M.MM.mohr, 1e-9, 'iron limits');
  near(M.theoreticalG(0.03, 0.025), 0.025 * M.MM.mohr, 1e-9, 'ammonium sulphate limits');
  near(M.sHex(20), 26.9, 1e-9, 'the handbook anchor: 26.9 g of the hexahydrate per 100 g of water at 20 °C');
  assert.ok(M.sHex(80) > 70 && M.sHex(80) < 95 && M.sHex(0) < 20 && M.sHex(60) > M.sHex(40), 'it is much more soluble hot');
  near(M.sHex(80) / M.sHex(20), Math.exp((16000 / 8.314462618) * (1 / 293.15 - 1 / 353.15)), 1e-9, 'with a van’t Hoff slope of 16 kJ/mol');
  near(7.0 / M.MM.fe7 * M.MM.mohr, 9.873, 0.01, '7 g of ferrous sulphate heptahydrate can make at most 9.87 g of Mohr’s salt');
  near(M.kOx(88, 1e-12) / M.kOx(60, 1e-12), Math.exp((M.OX.Ea / 8.314462618) * (1 / 333.15 - 1 / 361.15)), 0.02, 'the air oxidises Fe²⁺ faster hot, with an activation energy of 80 kJ/mol');
  assert.ok(M.kOx(88, 0.05) < 0.02 * M.kOx(88, 1e-9), 'acid stops it: 0.05 M H⁺ slows it fifty-fold or more');
  assert.ok(M.pptFraction(1e-5) > 0.99 && M.pptFraction(0.3) < 0.01, 'iron(III) is precipitated at low acidity and held in solution in acid');
  ok.push('stoichiometry and data: molar masses from atomic masses, Mohr’s salt = FeSO₄·7H₂O + (NH₄)₂SO₄ − H₂O, theoretical yield from the limiting salt, 26.9 g/100 g at 20 °C with a 16 kJ/mol van’t Hoff slope, oxidation with Ea 80 kJ/mol and stopped by acid');
}

/* ── 2 · The textbook preparation ──────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const { a, truth, row, s } = ideal;
  assert.equal(s.stage, 'cake', 'the bench ends with the crystals on the paper');
  assert.equal(s.log.length, 3, 'two salts and the product are in the notebook');
  assert.deepEqual(s.log.map((r) => r.kind), ['reagent', 'reagent', 'product']);
  near(a.fe, 7.0, 0.06, 'the ferrous sulphate on the display'); near(a.as, 3.5, 0.06, 'the ammonium sulphate on the display');
  assert.ok(a.yieldPct > 50 && a.yieldPct < 68, `the notebook yield is ${a.yieldPct.toFixed(1)} % (50–68 expected: Mohr’s salt is still soluble in the cold liquor)`);
  assert.ok(row.reading > 4.9 && row.reading < 6.8, `${row.reading} g of crystals`);
  assert.ok(truth.purity > 0.995, `pure (${truth.purity.toFixed(3)})`);
  assert.ok(truth.sizeMm > 0.3 && truth.sizeMm < 0.8, `${truth.sizeMm.toFixed(2)} mm crystals`);
  assert.equal(row.note, '', 'a good preparation has nothing written against it');
  has(row.conditions, '5 drops of acid', 'the conditions are in the row'); has(row.conditions, 'rod test positive', 'the rod test is in the row'); has(row.conditions, 'ethanol', 'and so is the wash');
  /* The recorded masses are what the display said, not what was in the boat. */
  const dFe = Math.abs(a.fe - truth.fe); const dAs = Math.abs(a.as - truth.as);
  assert.ok(dFe > 0 && dFe < 0.04 && dAs > 0 && dAs < 0.04, `what is written differs from what went in by a few hundredths (${dFe.toFixed(3)}, ${dAs.toFixed(3)})`);
  near(a.theory, Math.min(a.fe / M.MM.fe7, a.as / M.MM.as) * M.MM.mohr, 1e-9, 'the theoretical yield comes from the masses that were WRITTEN DOWN');
  near(a.yieldPct, (100 * row.reading) / a.theory, 1e-9, 'and so does the percentage yield');
  assert.equal(a.limiting, REAGENTS.fe7.label, 'the notebook names the limiting reagent from the written masses: 7.0 g of the iron salt is 0.0252 mol against 0.0265 mol of ammonium sulphate');
  /* Everything that was not made is somewhere: the signed loss rows add up to the Mohr’s salt in the product, to the microgram. */
  const sum = truth.loss.reduce((x, [, g]) => x + g, 0);
  near(sum, truth.mohr, 1e-6, 'theory − oxidised − still dissolved − washed away − dehydrated + dried-on liquor = the Mohr’s salt in the product');
  ok.push(`the textbook run: ${a.yieldPct.toFixed(1)} % (${row.reading} g of ${truth.sizeMm.toFixed(2)} mm crystals, purity ${truth.purity.toFixed(3)}), nothing flagged; the written masses differ from the true ones by a few hundredths and the theory is computed from what was written; the loss rows add up to the product`);
}

/* ── 3 · Each mistake costs what it should, and is written down ────────────────────────────────────────────────────────────────────────── */
const nb = ideal.a.yieldPct;
{
  const noAcid = student({ drops: 0 });
  has(note(noAcid), 'no acid', 'no acid is flagged'); has(note(noAcid), 'Fe²⁺ was oxidised', 'with the iron lost'); has(noAcid.row.appearance, 'yellow-brown', 'and the crystals look it');
  assert.ok(noAcid.truth.purity < ideal.truth.purity - 0.03, `without acid the product is only ${(100 * noAcid.truth.purity).toFixed(1)} % Mohr’s salt`);
  assert.ok(noAcid.truth.mohr < ideal.truth.mohr - 0.15, 'and holds less of it');
  const lostFe = noAcid.truth.loss.find(([l]) => l.includes('oxidised'))[1];
  assert.ok(lostFe < -0.3 && lostFe > -1.2, `${(-lostFe).toFixed(2)} g of the theoretical yield went as iron(III)`);

  const shortAs = student({ as: 2.0 });
  has(note(shortAs), 'not equimolar', 'too little ammonium sulphate'); has(note(shortAs), 'short of (NH₄)₂SO₄', 'named');
  assert.equal(shortAs.a.limiting, REAGENTS.as.label, 'the notebook names the limiting reagent from what was written');
  near(shortAs.a.theory, (2.0 / M.MM.as) * M.MM.mohr, 0.2, 'and takes the theory from it');

  const excess = student({ as: 6.0, heat: 10 });
  has(note(excess), 'too much (NH₄)₂SO₄', 'too much ammonium sulphate');
  assert.ok(excess.a.yieldPct > nb + 20, `the common-ion effect: ${excess.a.yieldPct.toFixed(0)} % against ${nb.toFixed(0)} % with equimolar salts`);

  const early = student({ heat: 3 });
  has(note(early), 'lifted off the bath before the crystallisation point', 'lifted early');
  assert.ok(early.a.yieldPct < nb - 20, `lifted at once the yield is ${early.a.yieldPct.toFixed(0)} %`);

  const over = student({ heat: 30 });
  has(note(over), 'evaporated too far', 'over-evaporated'); has(note(over), 'driven off', 'and the dish ran dry');
  assert.ok(over.truth.sizeMm < 0.3, `fine crystals from a dish that was boiled down (${over.truth.sizeMm.toFixed(2)} mm)`);
  assert.ok(over.a.yieldPct > nb + 20, 'nearly everything comes down, which is not the same as a good preparation');

  const slow = student({ cooling: 'slow', coolMin: 900 }); const ice = student({ cooling: 'ice', coolMin: 30 });
  assert.ok(slow.truth.sizeMm > 1.8 * ideal.truth.sizeMm, `covered and left: ${slow.truth.sizeMm.toFixed(2)} mm against ${ideal.truth.sizeMm.toFixed(2)} mm on the bench`);
  assert.ok(ice.truth.sizeMm < 0.6 * ideal.truth.sizeMm, `plunged into ice: ${ice.truth.sizeMm.toFixed(2)} mm`);
  has(note(ice), 'very fine crystals', 'ice');
  assert.ok(ice.a.yieldPct > nb + 8, 'ice takes more out of the liquor');

  const warmCool = student({ cooling: 'slow', coolMin: 500 });
  has(note(warmCool), 'filtered while the dish was still', 'filtered warm'); assert.ok(warmCool.a.yieldPct < slow.a.yieldPct, 'and left some behind');
  const clear = student({ coolMin: 5 });
  assert.equal(clear.filtered, false, 'five minutes on the bench: the liquor is clear and supersaturated');
  assert.equal(clear.s.message.key, 'filter-empty', 'the filter is refused with a reason'); assert.equal(clear.s.stage, 'standing', 'and the dish is still standing');

  const water = student({ wash: { kind: 'water', ml: 20 } }); const icew = student({ wash: { kind: 'icewater', ml: 5 } });
  has(note(water), 'washed with 20 mL of water', 'water wash'); assert.ok(water.a.yieldPct < 0.6 * nb, `${water.a.yieldPct.toFixed(0)} % after 20 mL of water`);
  has(note(icew), 'ice-cold water', 'ice-cold water'); assert.ok(icew.a.yieldPct < nb - 3 && icew.a.yieldPct > water.a.yieldPct, 'a little ice-cold water costs less');
  const noWash = student({ wash: null });
  has(note(noWash), 'not washed', 'no wash'); assert.ok(Math.abs(noWash.a.yieldPct - nb) < 3, 'an ethanol wash costs next to nothing; none is flagged');

  const wet = student({ dry: { press: false, minutes: 0, oven: 0 } });
  has(note(wet), 'weighed while still wet', 'wet'); assert.ok(wet.row.reading > wet.truth.mohr + 0.3, 'the balance reads solvent as product');
  assert.ok(wet.a.yieldPct > ideal.a.yieldPct + 3, 'and the yield looks better than it is');
  const oven = student({ dry: { press: true, minutes: 0, oven: 20 } });
  has(note(oven), 'water of crystallisation', 'oven'); has(note(oven), '20 min at 100 °C', 'and for how long'); assert.ok(oven.row.reading < ideal.row.reading - 0.2, 'the crystals have lost water');
  has(oven.row.conditions, 'oven 20 min', 'the oven is in the conditions');

  const untared = student({ tare: false });
  has(note(untared), 'not tared', 'a boat that was not tared');
  near(untared.a.fe, untared.truth.fe + 1.62, 0.06, 'the boat is in the written mass');

  /* The loss rows add up in every one of them. */
  for (const [n, r] of Object.entries({ noAcid, shortAs, excess, early, over, slow, ice, water, icew, wet, oven, untared })) {
    near(r.truth.loss.reduce((x, [, g]) => x + g, 0), r.truth.mohr, 1e-6, `the loss rows add up (${n})`);
  }
  ok.push('mistakes: no acid (iron(III), yellow-brown, lower purity), short and excess (NH₄)₂SO₄ (limiting reagent from the written masses; common-ion yield), lifted early (−30 points), boiled dry (fine, dehydrated), ice and covered cooling (size order), filtered warm, a clear liquor that will not filter, water and ice-water and no wash, weighed wet, oven, untared boat: each flagged in the notebook, each with its cost; the loss rows add up in all of them');
}

/* ── 4 · The glass rod, the water, the scratch ───────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createMohr({ register: false }); const S = b.useStore; const R = makeRobot(S, b.engine);
  R.weigh('fe7', 7.0); R.weigh('as', 3.5); R.prepare({}); R.call('place');
  const ranks = []; let first = null; let tFirst = null;
  for (let m = 1; m <= 40 && first === null; m += 1) {
    R.call('wait', 1);
    if (m >= 3) {
      R.call('rodTest'); const look = S.getState().rod.look; ranks.push(RANK[look]);
      if (look === 'crystals') { first = ranks.length; tFirst = S.getState().dish.bathS / 60; }
    }
  }
  assert.ok(first !== null, 'the rod shows crystals within 40 minutes');
  for (let i = 1; i < ranks.length; i += 1) assert.ok(ranks[i] >= ranks[i - 1], `the rod test never goes backwards while the dish evaporates (${ranks.join('')})`);
  assert.equal(ranks[0], 0, 'at first the drop stays clear'); assert.ok(ranks.includes(1), 'then a faint film shows before the crystals do');
  assert.ok(tFirst > 8 && tFirst < 16, `positive after ${tFirst.toFixed(1)} min on the bath`);
  assert.equal(S.getState().message.key, 'rod-crystals');
  assert.ok(S.getState().rod.t >= 5 && S.getState().rod.t <= 20, 'and it says after how many seconds the crystals showed');
  /* More water takes it back. */
  R.call('addWater', 5); R.call('wait', 1); R.call('rodTest');
  assert.ok(RANK[S.getState().rod.look] < 2, `five mL of water and the rod is back to ${S.getState().rod.look}`);
  /* A scratch only means something in a clear solution. */
  R.call('scratch'); assert.equal(S.getState().message.key, 'scratched', 'scratching a clear solution is allowed and says so');
  R.call('wait', 15); R.call('rodTest');
  const cry = S.getState().dish.nC > 1e-6;
  if (cry) { R.call('scratch'); assert.equal(S.getState().message.key, 'scratch-have', 'there are crystals: no point scratching'); }
  /* Hot filtering: a clear solution is refused when crystals are in it; a cloudy one comes clear. */
  const c = createMohr({ register: false }); const Sc = c.useStore; const Rc = makeRobot(Sc, c.engine);
  Rc.weigh('fe7', 7.0); Rc.weigh('as', 3.5); Rc.prepare({ water: 40, drops: 0 }); Rc.call('place'); Rc.call('wait', 25);
  const cloudy = M.view(Sc.getState().dish).turbid;
  assert.ok(cloudy > 0.02, `without acid the hot solution has gone cloudy (${cloudy.toFixed(3)})`);
  assert.equal(Sc.getState().world.view.turbid, cloudy, 'and the picture is driven by the same number');
  Rc.call('hotFilter');
  assert.equal(Sc.getState().message.key, 'hot-filtered');
  assert.ok(M.view(Sc.getState().dish).turbid < 0.2 * cloudy, 'filtered hot, the precipitate is on the paper and the filtrate is clear');
  ok.push(`the rod: clear, then faint, then crystals after ${tFirst.toFixed(1)} min on the bath, never backwards; water takes it back; scratching is only allowed in a clear solution; a cloudy iron(III) solution comes clear when filtered hot`);
}

/* ── 5 · The balance ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createMohr({ register: false }); const S = b.useStore; const E = b.engine; const R = makeRobot(S, E);
  R.call('toggleBoat'); R.settle(10);
  near(E.display(S.getState()).value, 1.62, 0.03, 'an empty boat weighs 1.62 g');
  R.call('tare'); R.settle(8);
  near(E.display(S.getState()).value, 0, 0.011, 'tared');
  R.call('setSpoon', 0.4); R.call('scoop'); R.settle(0.4);
  assert.equal(E.display(S.getState()).stable, false, 'the display is unsettled for the first moments after something has been added');
  R.settle(8);
  const one = E.display(S.getState());
  assert.ok(one.stable && one.value >= 0.34 && one.value <= 0.46, `a scoop of about 0.4 g shows ${one.value}`);
  /* A scoop is never exactly the size you set. */
  const sizes = new Set(); for (let i = 0; i < 5; i += 1) { R.call('scoop'); R.settle(5); sizes.add(E.display(S.getState()).value); }
  assert.ok(sizes.size === 5, 'five scoops, five different masses');
  /* Noting a mass before the display settles is written down. */
  R.call('tipBack'); R.settle(6); R.call('scoop'); R.settle(0.4); R.call('tipIn');
  const hasty = S.getState().log.at(-1);
  assert.equal(hasty.stable, false, 'noted at once'); has(hasty.note, 'display not settled', 'and the notebook says so');
  assert.ok(Math.abs(hasty.reading - S.getState().loaded.fe) > 0.01 || hasty.reading !== 0, 'what was noted is the display, not the boat');
  /* The refusals. */
  const c = createMohr({ register: false }); const Sc = c.useStore; const Rc = makeRobot(Sc, c.engine);
  Rc.call('scoop'); assert.equal(Sc.getState().message.key, 'scoop-no-boat', 'no boat on the pan');
  Rc.call('toggleBoat'); Rc.call('setReagent', 'fe7'); Rc.call('scoop'); Rc.call('setReagent', 'as'); Rc.call('scoop');
  assert.equal(Sc.getState().message.key, 'scoop-mixed', 'two salts in one boat is refused');
  Rc.call('tipBack'); Rc.call('tipIn'); assert.equal(Sc.getState().message.key, 'tip-empty', 'nothing to tip');
  Rc.weigh('fe7', 7.0); Rc.call('setReagent', 'fe7'); Rc.call('toggleBoat'); Rc.call('scoop');
  assert.equal(Sc.getState().message.key, 'scoop-twice', 'the same salt twice is refused');
  /* The product on the watch glass loses solvent while the display is watched. */
  const wet = student({ dry: { press: false, minutes: 0, oven: 0 }, reveal: false });
  const before = wet.row.reading;
  wet.R.call('wait', 10);
  const after = wet.E ? 0 : wet.engine.display(wet.R.get()).value;
  assert.ok(after < before - 0.03, `wet crystals on the watch glass lose weight as the solvent goes: ${before} → ${after.toFixed(2)} g`);
  ok.push('the balance: 1.62 g boat, tare to 0.00, a scoop is never the size set, a hasty reading is written down as unsettled, refusals for no boat / two salts / empty boat / the same salt twice, wet crystals drift down');
}

/* ── 6 · The bench as a machine ────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const b = createMohr({ register: false }); const S = b.useStore; const E = b.engine; const R = makeRobot(S, E); const m = b.machine;
  const stage = () => [S.getState().stage, m.state];
  const same = () => { const [a, c] = stage(); assert.equal(a, c, 'the store stage is the machine state'); return a; };
  assert.equal(same(), 'weighing');
  R.call('place'); assert.equal(same(), 'weighing', 'nothing to heat'); assert.equal(S.getState().message.key, 'place-early');
  R.weigh('fe7', 7.0); R.call('place'); assert.equal(same(), 'weighing', 'one salt is not enough');
  R.weigh('as', 3.5); R.prepare({}); R.call('place'); assert.equal(same(), 'onBath');
  R.call('filter'); assert.equal(same(), 'onBath', 'cannot filter a dish on the bath'); assert.equal(S.getState().message.key, 'filter-hot');
  const before = m.snapshot().refused;
  assert.equal(m.send('FILTER', { crystals: true }), false, 'the machine itself refuses FILTER on the bath'); assert.equal(m.snapshot().refused, before + 1, 'and counts it');
  assert.deepEqual(m.events().sort(), ['LIFT', 'RESET'].sort(), 'what the machine would accept now');
  R.call('wait', 10); R.call('lift'); assert.equal(same(), 'standing'); R.call('lift'); assert.equal(S.getState().message.key, 'lift-no');
  R.call('filter'); assert.equal(same(), 'standing', 'no crystals, no filtering'); assert.equal(S.getState().message.key, 'filter-empty');
  assert.equal(m.send('FILTER', { crystals: false }), false, 'the guard looks at the payload');
  R.call('place'); assert.equal(same(), 'onBath', 'back on the bath');
  R.call('lift'); R.call('setCooling', 'ice'); R.call('wait', 30); R.call('filter'); assert.equal(same(), 'cake');
  R.call('place'); assert.equal(S.getState().message.key, 'place-late', 'nothing goes back on the bath once it is filtered'); assert.equal(same(), 'cake');
  R.call('wash'); R.call('toggleGlass'); R.call('rodTest'); assert.equal(S.getState().message.key, 'rod-no', 'no rod test on the paper');
  const rows = S.getState().log.length; assert.ok(rows >= 2, 'two salts are in the notebook');
  R.call('reset'); assert.equal(same(), 'weighing', 'a fresh bench'); assert.equal(S.getState().log.length, rows, 'keeps the notebook'); assert.equal(S.getState().benchNo, 2);
  assert.equal(S.getState().dish, null); assert.equal(S.getState().cake, null); assert.equal(S.getState().loaded.fe, 0);
  ok.push('the machine: weighing → onBath ⇄ standing → cake, PLACE needs both salts, FILTER needs a standing dish with crystals (and the machine refuses and counts it otherwise), nothing goes back on the bath once filtered, RESET returns to weighing keeping the notebook; the store’s stage is always the machine’s state');
}

/* ── 7 · Time, determinism, and what stays hidden ──────────────────────────────────────────────────────────────────────────────────────── */
{
  const a = student({ seed: 7 }); const c = student({ seed: 7 }); const d = student({ seed: 99 });
  assert.deepEqual(a.s.log.map((r) => [r.reading, r.note]), c.s.log.map((r) => [r.reading, r.note]), 'two students with the same seed write the same notebook');
  assert.equal(a.truth.mohr, c.truth.mohr, 'and the same product');
  assert.notDeepEqual(a.s.log.map((r) => r.reading), d.s.log.map((r) => r.reading), 'a different balance gives different numbers');
  /* The clock: ×60 is sixty times faster, and the same dish. */
  const x = createMohr({ register: false }); const sx = x.useStore; const rx = makeRobot(sx, x.engine);
  rx.weigh('fe7', 7.0); rx.weigh('as', 3.5); rx.prepare({}); rx.call('place');
  const t0 = sx.getState().elapsed; sx.setState({ timeScale: 60 }); for (let i = 0; i < 60; i += 1) sx.getState().tick(0.05);
  near(sx.getState().elapsed - t0, 180, 1e-6, 'sixty frames of 0.05 s at ×60 is 180 s of bench time');
  const y = createMohr({ register: false }); const ry = makeRobot(y.useStore, y.engine);
  ry.weigh('fe7', 7.0); ry.weigh('as', 3.5); ry.prepare({}); ry.call('place');
  const sy = y.useStore; sy.setState({ timeScale: 1 }); for (let i = 0; i < 20 * 180; i += 1) sy.getState().tick(0.05);
  near(sx.getState().dish.tC, sy.getState().dish.tC, 0.8, 'a dish heated for three minutes at ×60 and at ×1 is at the same temperature');
  near(sx.getState().dish.evapKg, sy.getState().dish.evapKg, 2e-4, 'and has lost the same water');
  /* The answer stays shut. */
  const g = createMohr({ register: false }); const Sg = g.useStore; const Rg = makeRobot(Sg, g.engine);
  Rg.textbook();
  assert.equal(Sg.getState().truth, null, 'nothing is revealed by weighing the product'); assert.equal(Sg.getState().analysis.truth, null);
  assert.equal(Sg.getState().revealed, false);
  Sg.getState().clearRows(); assert.equal(Sg.getState().log.length, 0);
  Sg.getState().reveal(); assert.equal(Sg.getState().revealed, false, 'with no product in the notebook there is nothing to open'); assert.equal(Sg.getState().message.key, 'need-product');
  Sg.getState().reset(); Sg.getState().reveal(); assert.equal(Sg.getState().revealed, false, 'nor on a fresh bench');
  const e = student({ reveal: false }); assert.equal(e.s.truth, null);
  e.R.call('reveal'); assert.ok(e.R.get().revealed && e.R.get().truth.mohr > 0, 'opened on request');
  ok.push('time and secrets: same seed, same notebook; a different balance, different numbers; ×60 is exactly sixty times faster and ends at the same dish; no truth in the state until the results are opened, and only once a product is in the notebook');
}

/* ── 8 · Cooling regimes, from the engine ───────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const dishAt = (mode, minutes) => {
    let c = M.newDish({ feG: 7.0, asG: 3.33, waterMl: 20, acidDrops: 5 });
    for (let i = 0; i < 900; i += 1) c = M.advance(c, { bathC: 100, onBath: true, cooling: 'bench', roomC: 25 }, 1);   // 15 min on the bath
    for (let s = 0; s < minutes * 60; s += 15) c = M.advance(c, { bathC: 25, onBath: false, cooling: mode, roomC: 25 }, 15);
    return c;
  };
  const t30 = { bench: dishAt('bench', 30).tC, slow: dishAt('slow', 30).tC, ice: dishAt('ice', 30).tC };
  assert.ok(t30.ice < t30.bench && t30.bench < t30.slow, `after 30 minutes: ice ${t30.ice.toFixed(1)} °C, bench ${t30.bench.toFixed(1)} °C, covered ${t30.slow.toFixed(1)} °C`);
  assert.ok(t30.ice < 12, 'ice has cooled it nearly to the bath’s temperature in half an hour');
  ok.push(`cooling: after half an hour ice is at ${t30.ice.toFixed(0)} °C, the open bench at ${t30.bench.toFixed(0)} °C, the covered dish at ${t30.slow.toFixed(0)} °C`);
}

console.log('\nXII-CHE-F01 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
