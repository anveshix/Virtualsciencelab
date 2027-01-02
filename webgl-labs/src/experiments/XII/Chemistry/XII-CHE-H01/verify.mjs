/**
 * verify.mjs — XII-CHE-H01, tests for functional groups.
 *
 * What is checked is what the sheet says a student must be able to do and must not be able to get wrong without the bench saying so: that the eleven tests give, on ten compounds, the
 * results of the textbook (110 cells, each from the solver, none written down), that the traps are real (hexane takes the bromine into its own layer and does not decolourise it; Baeyer's
 * reagent is bleached by phenols, aldehydes and anilines as well as by alkenes; Lucas' reagent takes minutes for a secondary alcohol and nothing happens to ethanol; Tollens' reagent is made
 * in the tube and gives a mirror at 60 °C but a black deposit at the boil; Fehling's does not oxidise benzaldehyde and needs heat; a diazonium salt survives only in ice and needs enough
 * acid), that a test read too soon or run badly is flagged in the notebook with its reason and not counted as evidence, that a systematic student working from the notebook's readings
 * identifies all ten bottles, and that the advice after a wrong answer is drawn from the notebook and never from which compound is in the bottle.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useOrganic as S } from './engine/useOrganic.js';
import { engine, BOTTLES, ORDER, compoundIdOfBottle, classOfBottle, runStandard, modelEvidence, TESTS, EXPECT, CLASSES, CLASS_OF, BOTTLE_IDS } from './engine/organic.js';
import { solidMg, activeOf, tubeOf, DROP_ML } from '../../../../shared/organic/createOrganicEngine.js';
import { COMPOUNDS } from '../../../../shared/organic/library.js';
import { describeTube } from '../../../../shared/organic/chemistry.js';
import { student } from './robot.mjs';

const ok = [];
const get = () => S.getState();
const bottleOf = (id) => ORDER.map((o) => BOTTLE_IDS[o]).indexOf(id) + 1;
const fresh = (id, tube = 'A', scale = 30) => { get().reset(); get().setTimeScale(scale); get().setBottle(bottleOf(id)); get().clearLog(); get().select(tube); };
const add = (reagent, n) => { get().setReagent(reagent); get().setDrops(n); get().addPicked(); };
const tick = (sec) => { for (let i = 0; i < Math.ceil(sec / (0.05 * get().timeScale)); i += 1) get().tick(0.05); };
const tube = (id = get().active) => tubeOf(get(), id);
const rec = () => { get().record(); return get().log.at(-1); };
const obs = (id) => tube(id).obs;
const T = (id) => TESTS.find((t) => t.id === id);
const std = (cid, test) => runStandard(cid, T(test));

/* ── 1 · Ten bottles, ten compounds, eight classes ───────────────────────────────────────────────────────────────────────────────────────────── */
{
  assert.equal(BOTTLES, 10); assert.equal(new Set(ORDER).size, 10, 'every compound is in exactly one bottle');
  const ids = Array.from({ length: BOTTLES }, (_, i) => compoundIdOfBottle(i + 1));
  assert.equal(new Set(ids).size, 10); assert.notEqual(ids.join(), BOTTLE_IDS.join(), 'the bottles are not in the catalogue order');
  for (const cl of Object.keys(CLASSES)) assert.ok(BOTTLE_IDS.some((id) => CLASS_OF[id] === cl), `class ${cl} is on the bench`);
  for (const id of BOTTLE_IDS) { assert.ok(COMPOUNDS[id], id); assert.equal(Object.keys(EXPECT[id]).length, TESTS.length + 1, `${id}: the textbook row is complete (11 tests and litmus)`); }
  assert.equal(TESTS.length, 11);
  assert.equal(engine.CFG.reagents.length, 18, 'seventeen reagents and the unknown on the shelf');
  assert.deepEqual(Array.from({ length: BOTTLES }, (_, i) => classOfBottle(i + 1)).sort(), [...BOTTLE_IDS.map((id) => CLASS_OF[id])].sort());
  ok.push(`10 bottles hold 10 different compounds (${ids.map((id) => COMPOUNDS[id].name).join(', ')}) in a fixed shuffled order; all 8 classes (alkene, alkane, alcohol, phenol, aldehyde, ketone, acid, amine) are among them, with 11 tests and a full textbook row for each`);
}

/* ── 2 · The textbook matrix, from the solver ──────────────────────────────────────────────────────────────────────────────────────────────────── */
let cells = 0;
{
  const wrong = [];
  for (const id of BOTTLE_IDS) for (const t of TESTS) {
    const r = std(id, t.id); cells += 1;
    if (r.positive !== EXPECT[id][t.id]) wrong.push(`${id}/${t.id}: got ${r.positive}, textbook ${EXPECT[id][t.id]} (${r.text})`);
    /* A standard procedure is run properly: nothing is flagged, except a layer of the unknown itself in Lucas' reagent. */
    const bad = r.faults.filter((f) => !/layer of the unknown itself/.test(f));
    if (bad.length) wrong.push(`${id}/${t.id}: the standard procedure is flagged: ${bad.join('; ')}`);
  }
  assert.deepEqual(wrong, [], `the matrix has cells that disagree:\n${wrong.join('\n')}`);
  /* Litmus, in water, from the same bench: only the acid. */
  for (const id of BOTTLE_IDS) {
    fresh(id); add('water', 40); add('sample', 5); get().dipLitmus('blue'); const r = get().log.at(-1);
    assert.equal(r.positive, EXPECT[id].litmus, `${id}: litmus (${r.observation})`);
  }
  ok.push(`all ${cells} cells of the matrix — 10 compounds × 11 tests — come out as the textbook says (each from the rate laws and equilibria, none looked up), the standard procedures raise no flag, and litmus reddens only for ethanoic acid (phenol, a weak acid, leaves it purple)`);
}

/* ── 3 · The traps ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* Bromine water and hexane: the bromine goes into the hexane layer; nothing has reacted. Hexene uses it up. */
  const hexane = std('hexane', 'br2'); const hexene = std('hexene', 'br2');
  assert.equal(hexane.positive, false); assert.ok(hexane.obs.layer && !hexane.obs.layer.colourless, `the hexane layer takes the bromine colour: "${hexane.obs.layer?.name}"`);
  assert.ok(hexane.obs.Br2.total > 0.0495, 'and all 0.05 mmol of the bromine (20 drops of 0.05 M) is still there');
  assert.ok(hexane.obs.Br2.org / hexane.obs.Br2.aq > 26, 'about 27 times as concentrated in the hexane as in the water');
  assert.equal(hexene.positive, true); assert.ok(hexene.obs.Br2.total < 0.01, 'hexene uses the bromine up');
  /* Unshaken hexene: the two liquids meet only at their surface, so after 20 s most of the bromine is still there; shaken, it is gone. */
  const quick = (shaken) => { fresh('hexene'); add('sample', 5); add('br2', 20); if (shaken) get().shake(); tick(20); return tube().content.n.Br2 / (20 * DROP_ML * 0.05); };
  const still = quick(false); const gone = quick(true);
  assert.ok(still > 0.15 && gone < 0.03 && still > 10 * gone, `bromine left after 20 s: ${(still * 100).toFixed(0)} % unshaken, ${(gone * 100).toFixed(1)} % shaken`);
  fresh('hexene'); add('sample', 5); add('br2', 20); tick(20); const noShake = rec();
  assert.ok(noShake.faults.some((f) => /no shaking|too little|standing/.test(f)) || noShake.positive, 'an unshaken, unfinished test is flagged or finished');
  /* Baeyer's reagent is not specific. */
  const bleached = BOTTLE_IDS.filter((id) => std(id, 'baeyer').positive);
  assert.deepEqual(bleached.sort(), ['ald', 'aniline', 'bza', 'hexene', 'phenol'].sort(), 'Baeyer’s is bleached by alkenes, phenols, aldehydes and anilines alike');
  /* … and an acid does not bleach it: 5 drops of 2 M ethanoic acid (0.5 mmol) only turn the 0.5 mmol of carbonate in 1 mL of the reagent to hydrogencarbonate, so nothing fizzes; four times as much does. */
  const acid = std('acetic', 'baeyer'); assert.equal(acid.positive, false); assert.ok(acid.obs.gas === 0 && /purple|violet|magenta/.test(acid.obs.name), `a little ethanoic acid leaves Baeyer’s purple and still: "${acid.text}"`);
  fresh('acetic'); add('baeyer', 20); add('sample', 20); tick(15);
  assert.ok((tube().content.gasTotal.CO2 ?? 0) > 0.2, `but 20 drops fizz the carbonate (${(tube().content.gasTotal.CO2 ?? 0).toFixed(2)} mmol of CO₂)`); assert.equal(rec().positive, false, 'without bleaching the permanganate');
  /* Lucas: ethanol nothing, propan-2-ol cloudy only after minutes. */
  const lucas = (id, T25, secs) => { fresh(id); add('lucas', 20); add('sample', 5); get().shake(); if (T25 !== 25) { get().setPlate(String(T25)); get().setBath('hot'); } tick(secs); return obs(); };
  assert.ok(lucas('ipa', 25, 30).scatter < 0.1 && !lucas('ipa', 25, 30).layer, 'propan-2-ol: still clear after 30 s');
  assert.ok(lucas('ipa', 25, 300).scatter > 0.3 || lucas('ipa', 25, 300).layer, 'and cloudy after 5 min');
  assert.ok(!lucas('ethanol', 25, 600).layer, 'ethanol: still clear after 10 min');
  assert.ok(!lucas('ethanol', 60, 300).layer || lucas('ethanol', 60, 300).layer.mL < 0.05, 'ethanol: and only a trace even warm for 5 min');
  fresh('ipa'); add('lucas', 20); add('sample', 5); get().shake(); tick(30); const early = rec();
  assert.equal(early.positive, false); assert.ok(early.faults.some((f) => /too soon/.test(f)), `Lucas read at 30 s is flagged: ${early.note}`);
  tick(300); const late = rec(); assert.equal(late.positive, true); assert.equal(late.faults.length, 0, 'and fine at 5 min');
  /* Tollens': made in the tube. */
  fresh('ald'); add('agno3', 40); add('naoh', 1);
  assert.ok(solidMg(obs(), 'Ag2O') > 1, `silver nitrate and a drop of alkali: ${obs().solids.map((s) => s.info.look + ' ' + s.id).join(', ')}`);
  const partial = (drops) => { fresh('ald', 'D'); add('agno3', 40); add('naoh', 1); if (drops) add('nh3', drops); add('sample', 5); get().shake(); tick(20); return rec(); };
  const noAmmonia = partial(0);
  assert.ok(noAmmonia.faults.some((f) => /no ammonia/.test(f)), `Tollens’ without ammonia is flagged: ${noAmmonia.note}`);
  const noClear = partial(1);
  assert.ok(noClear.faults.some((f) => /silver oxide is still in the tube/.test(f)), `Tollens’ with the oxide not dissolved is flagged: ${noClear.note}`);
  const tollens = (id, plate, { preheat = false } = {}) => {
    fresh(id, 'D'); if (preheat) { get().setPlate(String(plate)); get().setBath('hot'); tick(400); }
    add('agno3', 40); add('naoh', 1); let k = 0; while (k < 80 && solidMg(obs(), 'Ag2O') > 0.05) { add('nh3', 1); k += 1; }
    add('sample', 5); get().shake(); get().setPlate(String(plate)); get().setBath('hot'); tick(preheat ? 60 : 300);
    return { k, o: obs(), row: rec() };
  };
  const t60 = tollens('ald', 60);
  assert.ok(t60.k >= 3 && t60.k <= 20, `ammonia dissolves the oxide in ${t60.k} drops`);
  assert.ok(t60.o.mirror && t60.o.mirror.mg > 0.4, `at 60 °C: a silver mirror (${t60.o.mirror?.mg.toFixed(1)} mg)`);
  assert.equal(t60.row.positive, true); assert.equal(t60.row.faults.length, 0);
  /* A tube that is put into the 96 °C bath warms over a minute or two and the silver comes down on the way, as a mirror; one that is already at 96 °C when the aldehyde meets the reagent gets it all at once, as a black powder. */
  const t96 = tollens('ald', 96); assert.ok(t96.o.mirror && t96.row.positive, 'put into the 96 °C bath: still a mirror');
  const hot = tollens('ald', 96, { preheat: true }); const dep = hot.o.allSolids.find((s) => s.id === 'Ag');
  assert.ok(!hot.o.mirror && dep && dep.mg > 5 && dep.info.look === 'black', `reagent already at 96 °C: a black deposit and no mirror (${hot.o.allSolids.map((s) => `${s.info.look} ${s.mg.toFixed(1)} mg`).join(', ')})`);
  assert.equal(hot.row.positive, true, 'which is still a positive result: silver was formed');
  assert.equal(tollens('bza', 60).row.positive, true, 'benzaldehyde gives the mirror too'); assert.equal(tollens('acetone', 60).row.positive, false, 'propanone does not');
  const unwarmed = (id) => { fresh(id, 'D'); add('agno3', 40); add('naoh', 1); while (solidMg(obs(), 'Ag2O') > 0.05) add('nh3', 1); add('sample', 5); get().shake(); tick(20); return rec(); };
  const cold = unwarmed('acetone');
  assert.equal(cold.positive, false); assert.ok(cold.faults.some((f) => /not warmed/.test(f)), `a negative from an unwarmed tube read after 20 s is inconclusive: ${cold.note}`);
  assert.equal(unwarmed('ald').positive, true, 'while ethanal, which reduces Tollens’ reagent even cold, is positive and needs no excuse');
  /* Fehling's: benzaldehyde does not reduce it, heat is needed, and an acid sample spends the alkali. */
  assert.equal(std('bza', 'fehling').positive, false, 'benzaldehyde: Fehling’s negative'); assert.equal(std('ald', 'fehling').positive, true);
  const feh = (id, n, hot) => { fresh(id); add('fehA', 20); add('fehB', 20); add('sample', n); get().shake(); if (hot) { get().setPlate('96'); get().setBath('hot'); } tick(hot ? 240 : 120); return rec(); };
  const fehCold = feh('ald', 5, false); assert.equal(fehCold.positive, false); assert.ok(fehCold.faults.some((f) => /not heated/.test(f)), `unheated: ${fehCold.note}`);
  const fehAcid = feh('acetic', 40, true); assert.ok(fehAcid.faults.some((f) => /used up the alkali/.test(f)), `an acid sample spends the alkali: ${fehAcid.note}`);
  fresh('ald'); add('fehA', 20); add('sample', 5); get().setPlate('96'); get().setBath('hot'); tick(240); const noB = rec();
  assert.ok(noB.faults.some((f) => /A and B have to be mixed/.test(f)), 'Fehling’s A without B is flagged');
  /* DNP: a yellow hydrazone from ethanal and propanone, an orange one from benzaldehyde. */
  const look = (id, test) => std(id, test).obs.allSolids.filter((s) => /^hz_/.test(s.id)).map((s) => s.info.look).join();
  assert.equal(look('ald', 'dnp'), 'yellow'); assert.equal(look('acetone', 'dnp'), 'yellow'); assert.equal(look('bza', 'dnp'), 'orange');
  assert.equal(std('acetic', 'dnp').positive, false, 'and an acid is not a carbonyl');
  /* Iodoform: the four with CH₃CO– or CH₃CH(OH)–; the phenol and the aniline make off-white triiodo compounds that are not iodoform. */
  const yellow = BOTTLE_IDS.filter((id) => std(id, 'iodoform').positive).sort();
  assert.deepEqual(yellow, ['acetone', 'ald', 'ethanol', 'ipa'].sort());
  const phen = std('phenol', 'iodoform'); assert.equal(phen.positive, false); assert.ok(phen.obs.allSolids.some((s) => s.id === 'tip'), 'phenol: a precipitate, but off-white, and not iodoform');
  fresh('ipa'); add('sample', 5); add('iodine', 20); get().shake(); tick(60); const noBase = rec();
  assert.ok(noBase.faults.some((f) => /not alkaline/.test(f)), `iodine without alkali is flagged: ${noBase.note}`);
  /* Hydrogencarbonate: only the acid. Neutral ferric chloride: violet only with phenol, and the acetate colour only once neutralised. */
  assert.deepEqual(BOTTLE_IDS.filter((id) => std(id, 'nahco3').positive), ['acetic']);
  assert.deepEqual(BOTTLE_IDS.filter((id) => std(id, 'fecl3').positive), ['phenol']);
  const ac = (neutralise) => { fresh('acetic'); add('water', 20); add('sample', 5); if (neutralise) add('naoh', 5); add('fecl3', 6); tick(10); return obs().sp.FeAc; };
  assert.ok(ac(true) > 20 * ac(false), 'ethanoic acid gives the red-brown iron(III) acetate only once it has been neutralised');
  /* Ceric ammonium nitrate: the alcohols go red; phenol and aniline are oxidised instead, to brown or dark solids. */
  assert.deepEqual(BOTTLE_IDS.filter((id) => std(id, 'can').positive).sort(), ['ethanol', 'ipa']);
  assert.ok(std('phenol', 'can').obs.allSolids.some((s) => s.id === 'phox'), 'phenol: a brown precipitate'); assert.ok(std('aniline', 'can').obs.allSolids.some((s) => s.id === 'anox'), 'aniline: a dark one');
  ok.push('hexane takes bromine into its own layer (27:1, all of it still there) while hexene uses it up in a shaken tube in seconds and an unshaken one slowly; Baeyer’s is bleached by hexene, phenol, both aldehydes and aniline, and an acid, in a little, leaves it purple (and in excess fizzes the carbonate in it without bleaching it); Lucas’ shows a secondary alcohol after minutes and ethanol not at all, and reading it at 30 s is flagged; Tollens’ is made in the tube (oxide, then 3–20 drops of ammonia), gives a mirror at 60 °C (and in a tube put into the 96 °C bath) and a black deposit when the reagent is already at 96 °C, works for benzaldehyde and not for propanone, and an undissolved oxide or an unwarmed tube is flagged; Fehling’s fails for benzaldehyde, unheated, without B, and with an acid sample; DNP gives yellow and orange hydrazones; iodoform is yellow for four compounds and the triiodophenol is not it; FeCl₃ is violet for phenol alone and acetate needs neutralising; CAN reddens the alcohols and oxidises phenol and aniline');
}

/* ── 4 · Diazotisation: cold, enough acid, in time ─────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const azo = ({ hcl = 25, cold = true, warm = 0, naphthol = 25, nitrite = 9, drops = 1 }) => {
    fresh('aniline', 'B'); add('sample', drops); add('hcl', hcl);
    if (cold) get().setBath('ice'); else get().setBath('air');
    tick(150); add('nano2', nitrite);
    if (warm) { get().setPlate('60'); get().setBath('hot'); tick(warm); get().setBath(cold ? 'ice' : 'air'); tick(60); } else tick(60);
    add('naphthol', naphthol); get().shake(); tick(20); return { o: obs(), row: rec(), c: tube().content };
  };
  const good = azo({});
  assert.equal(good.row.positive, true); assert.equal(good.row.faults.length, 0, `cold, enough acid: ${good.row.note}`);
  assert.ok(good.o.allSolids.some((s) => s.id === 'azo' && s.info.look === 'orange-red'), 'an orange-red precipitate: the azo dye');
  const hot = azo({ warm: 150 });
  assert.ok((hot.c.gasTotal.N2 ?? 0) > 0.08, `warmed after the nitrite: nitrogen bubbles off (${(hot.c.gasTotal.N2 ?? 0).toFixed(2)} mmol)`);
  assert.ok(solidMg(hot.o, 'azo') < 0.6 * solidMg(good.o, 'azo'), `and the dye is under 60 % of what the cold tube gave (${solidMg(hot.o, 'azo').toFixed(1)} against ${solidMg(good.o, 'azo').toFixed(1)} mg)`);
  assert.ok(hot.row.faults.some((f) => /decomposed/.test(f)), `the notebook says why: ${hot.row.note}`);
  const lean = azo({ hcl: 4 });
  assert.ok(solidMg(lean.o, 'dzam') > 1 && lean.row.faults.some((f) => /diazoamino/.test(f)), `too little acid: yellow diazoaminobenzene, flagged (${lean.row.note})`);
  assert.ok(solidMg(good.o, 'azo') > 5 * solidMg(lean.o, 'azo'), 'and a fraction of the azo dye');
  /* Warm for the whole time, but only for a minute or two: still mostly there (the decomposition is slow at 25 °C): temperature, not magic. */
  const room = azo({ cold: false });
  assert.ok(solidMg(room.o, 'azo') > 0.5 * solidMg(good.o, 'azo'), `at 25 °C for two minutes most of the diazonium is still there (${solidMg(room.o, 'azo').toFixed(1)} mg of dye)`);
  ok.push('diazotisation in ice with enough acid gives the orange-red azo dye; warmed to 60 °C after the nitrite it gives off nitrogen and a fraction of the dye and the notebook says why; with too little acid the free amine couples and yellow diazoaminobenzene forms and is flagged; at room temperature for two minutes it mostly survives');
}

/* ── 5 · A systematic student, working from its notebook ────────────────────────────────────────────────────────────────────────────────────── */
{
  const bot = student(S);
  const seenAll = []; let right = 0;
  for (let b = 1; b <= BOTTLES; b += 1) {
    const r = bot.identify(b); get().check();
    const v = get().verdicts[b];
    assert.ok(v.ok, `bottle ${b} (${compoundIdOfBottle(b)}): the student said ${r.answer}, the class is ${classOfBottle(b)}`);
    right += 1;
    const n = get().analysis.byBottle[b].tests;
    assert.ok(n >= (classOfBottle(b) === 'acid' ? 1 : 2), `bottle ${b}: conclusive tests behind the answer (${n})`);
    assert.ok(get().log.filter((x) => x.bottle === b && x.kind !== 'conclusion' && x.kind !== 'appearance').every((x) => x.faults.length === 0), `bottle ${b}: the student's rows are all conclusive`);
    seenAll.push(`${compoundIdOfBottle(b)}→${r.answer}`);
  }
  assert.equal(right, 10);
  ok.push(`a systematic student (hydrogencarbonate, FeCl₃, DNP then Tollens’, CAN, bromine water and Baeyer’s, then diazotisation), working only from the Reading column of its notebook, identifies all 10 bottles (${seenAll.join(', ')}) with no flagged rows`);
}

/* ── 6 · The notebook and what it says ─────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* A wrong answer that the notebook contradicts: the aniline bottle, tested with FeCl₃, and then called a phenol. */
  const bot = student(S);
  fresh('aniline'); get().look(); bot.run.fecl3(); get().setAnswer('phenol'); get().check();
  let m = get().message; assert.equal(m.key, 'wrong'); assert.match(m.detail, /Your row for “Neutral ferric chloride” is negative, and that is not what a phenol/, `the advice names the reading that clashes: "${m.detail}"`);
  for (const name of ['aniline', 'amine', 'hexene', 'alkene']) assert.doesNotMatch(m.detail + m.title, new RegExp(name, 'i'), `the advice does not name the compound (${name})`);
  /* A wrong answer the notebook cannot rule out: bromine water and Baeyer's on the aniline bottle, called an alkene. */
  fresh('aniline'); bot.run.br2(); bot.run.baeyer(); get().setAnswer('alkene'); get().check();
  m = get().message; assert.match(m.detail, /consistent with/); assert.match(m.detail, /alkene/); assert.match(m.detail, /run Neutral ferric chloride, then Diazotisation and coupling\./, `and says which tests would separate them: "${m.detail}"`);
  /* No tests at all: told so, and the class is not given away. */
  fresh('acetone'); get().setAnswer('alkene'); get().check(); m = get().message;
  assert.match(m.detail, /no conclusive tests/); assert.doesNotMatch(m.detail + m.title, /ketone|propanone/i);
  /* Right with one test: told that it is thin. */
  fresh('acetic'); bot.run.nahco3(); get().setAnswer('acid'); get().check(); m = get().message;
  assert.equal(m.key, 'right'); assert.match(m.detail, /Only 1 conclusive test/);
  /* Two tests in one tube: the second reagent is not the first one's, and the notebook says so. */
  fresh('hexene'); add('sample', 5); add('br2', 20); add('baeyer', 20); get().shake(); tick(60); const mixed = rec();
  assert.ok(mixed.faults.some((f) => /from another test is in this tube/.test(f)), `a tube with two tests' reagents is flagged: ${mixed.note}`);
  assert.equal(get().analysis.byBottle[get().ctx.bottle].tests, 0, 'and counts for nothing');
  /* The reading in the notebook is the tube's, whatever the bottle: the same doses on two different bottles give readings that differ. */
  fresh('hexene'); bot.run.br2(); const a = get().log.at(-1).positive; fresh('hexane'); bot.run.br2(); const b = get().log.at(-1).positive;
  assert.notEqual(a, b, 'bromine water reads positive on hexene and negative on hexane, from the tubes alone');
  ok.push('a wrong answer that the notebook contradicts is told which reading clashes, without the compound or the class named; one the notebook cannot rule out is told what it is consistent with and which test would separate them; no tests, or one, is told so; a tube with two tests’ reagents is flagged and counts for nothing');
}

/* ── 7 · The bench ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* A tube holds 15 mL; more runs over. */
  fresh('hexane'); for (let i = 0; i < 6; i += 1) add('water', 60);
  assert.ok(tube().content.spilledMl > 0 && obs().totalMl <= 15.001, `an overfilled tube spills (${tube().content.spilledMl.toFixed(1)} mL ran over)`);
  assert.equal(engine.statusOf(get()).key, 'spilled');
  /* A dry tube. */
  get().tip(); assert.equal(describeTube(obs()), 'an empty, dry tube');
  /* The water bath is a dial. */
  fresh('ethanol'); add('water', 20); get().setPlate('80'); get().setBath('hot'); tick(400); assert.ok(Math.abs(tube().tempC - 80) < 1, `a tube in the 80 °C bath comes to ${tube().tempC.toFixed(1)} °C`);
  get().setPlate('40'); tick(400); assert.ok(Math.abs(tube().tempC - 40) < 1, `and follows the dial down to ${tube().tempC.toFixed(1)} °C`);
  get().setBath('ice'); tick(400); assert.ok(Math.abs(tube().tempC - 2) < 1, 'ice: 2 °C');
  /* Looking, smelling, litmus: each writes its own line. */
  fresh('bza'); get().look(); add('sample', 5); get().smell();
  assert.match(get().log[0].observation, /colourless, oily liquid/); assert.match(get().log[1].observation, /bitter almonds/);
  fresh('hexane'); add('br2', 20); get().smell(); assert.equal(get().nose.hazard, true, 'bromine water: too strong to sniff'); assert.match(get().message.detail, /waft it towards you/);
  /* The clock: ×1 and ×30 give the same tube (Lucas, 5 min). */
  const lucas = (scale) => { fresh('ipa', 'A', scale); add('lucas', 20); add('sample', 5); get().shake(); tick(300); return tube().content.n.ipaCl; };
  const a = lucas(1); const b = lucas(30);
  assert.ok(a > 0.2 && Math.abs(a - b) / a < 0.04, `the chloride made in 5 min: ${a.toFixed(3)} mmol at ×1, ${b.toFixed(3)} at ×30`);
  /* Determinism: the same actions give the same notebook. */
  const run = () => { const bot = student(S); bot.identify(3); return JSON.stringify(get().log.map((r) => [r.test, r.observation, r.positive, r.faults])); };
  assert.equal(run(), run(), 'the same bottle, the same procedure, the same notebook');
  /* The model evidence is complete. */
  const ev = modelEvidence('acetone'); assert.equal(ev.length, TESTS.length); assert.ok(ev.every((e) => e.procedure && e.text));
  ok.push('a tube holds 15 mL and spills beyond it; a dry tube is empty; the water bath follows its dial (40, 80 °C) and ice gives 2 °C; look, smell and litmus each write a line (bitter almonds for benzaldehyde, bromine water too strong to sniff); ×1 and ×30 on the clock give the same chloride after 5 min to 4 %; the same procedure gives the same notebook; the model evidence has a procedure and a result for every test');
}

console.log('\nXII-CHE-H01 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
void activeOf;
