/**
 * verify.mjs — XII-CHE-K01, salt analysis with oxalate.
 *
 * What is checked is what the sheet says a student must be able to do and must not be able to get wrong without the bench saying so: that oxalate is told from carbonate (no gas with
 * dilute acid; calcium oxalate stays in acetic acid where calcium carbonate dissolves and fizzes; warm acidified permanganate goes colourless), that the permanganate test depends on
 * heat, acid and time and fails cold, without acid and when read too soon, that a systematic student working from the words in the notebook identifies all eight bottles, and that the
 * notebook and the verdict say what they should about a student who skipped the test. None of the observations is written down: they are what the solver gives for the tube.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useSalt as S } from './engine/useSalt.js';
import { SALTS, ORDER, BOTTLES, saltOfBottle, activeOf, tubeOf, modelEvidence, ANION_TESTS, CATIONS, ANIONS, CFG, limeWaterTest } from './engine/salt.js';
import { analyse, advice } from './engine/notebook.js';
import { student } from './robot.mjs';

const ok = [];
const get = () => S.getState();
const bottleOf = (id) => ORDER.map((o) => SALTS[o].id).indexOf(id) + 1;
const salt = (id) => SALTS.find((s) => s.id === id);
const ev = (id) => modelEvidence(salt(id));
const phrase = (id, which, g, i) => ev(id)[which][g][i].text.toLowerCase();
const fresh = (id, tube = 'A', scale = 30) => { get().reset(); get().setTimeScale(scale); get().setBottle(bottleOf(id)); get().clearLog(); get().select(tube); };
const add = (reagent, n) => { get().setReagent(reagent); get().setDrops(n); get().addPicked(); };
const tick = (sec) => { for (let i = 0; i < Math.ceil(sec / (0.05 * get().timeScale)); i += 1) get().tick(0.05); };
const mnLeft = (id = get().active) => { const t = tubeOf(get(), id); return (t.content.mmol.MnO4 ?? 0) / ((t.doses.kmno4 ?? 0) * 0.001); };
/** Seconds (the bench's own) until the permanganate in the active tube is below `frac` of what went in; null if not within `limit`. */
const timeTo = (frac, limit) => { const scale = get().timeScale; get().setTimeScale(4); const t0 = get().elapsed; let t = null; for (let i = 0; i < limit / 0.2; i += 1) { get().tick(0.05); if (mnLeft() < frac) { t = get().elapsed - t0; break; } } get().setTimeScale(scale); return t; };
const heated = () => { get().setBath('hot'); tick(300); };

/* ── 1 · Eight bottles, eight salts, oxalate and carbonate among them ──────────────────────────── */
{
  assert.equal(new Set(ORDER).size, BOTTLES, 'every salt is in exactly one bottle');
  const ids = Array.from({ length: BOTTLES }, (_, i) => saltOfBottle(i + 1).id);
  assert.equal(new Set(ids).size, 8); assert.notEqual(ids.join(), SALTS.map((s) => s.id).join(), 'the bottles are not in the catalogue order');
  const anions = new Set(SALTS.map((s) => s.anion));
  for (const a of Object.keys(ANIONS)) assert.ok(anions.has(a), `anion ${a} is on the bench`);
  assert.equal(salt('nh42c2o4').cation, salt('nh42co3').cation, 'oxalate and carbonate come with the same cation: only the anion tests can tell them apart');
  for (const s of SALTS) { assert.ok(CATIONS[s.cation] && ANIONS[s.anion], `${s.id}: its ions are in the answer lists`); assert.ok(ANION_TESTS[s.anion].length >= 2, `${s.id}: its anion has evidence`); }
  ok.push(`the 8 bottles hold 8 different salts (${SALTS.map((s) => s.formula).join(', ')}) in a fixed shuffled order; all five anions (sulfate, chloride, carbonate, nitrate, oxalate) are among them, and ammonium comes with both carbonate and oxalate`);
}

/* ── 2 · The textbook phrase for oxalate and carbonate, from the bench's own tests ─────────────── */
{
  const ox = 'nh42c2o4'; const co = 'nh42co3';
  assert.match(phrase(ox, 'anion', 0, 1), /no effervescence/, 'oxalate: no gas with dilute acid');
  assert.match(phrase(ox, 'anion', 1, 0), /white.*precipitate/, 'CaCl₂: white calcium oxalate');
  assert.match(phrase(ox, 'anion', 1, 1), /precipitate/, 'calcium oxalate does not dissolve in acetic acid');
  assert.match(phrase(ox, 'anion', 1, 2), /colourless solution$/, 'but dissolves in dilute HCl');
  assert.match(phrase(ox, 'anion', 2, 1), /colourless solution/, 'warm acidified permanganate: decolourised'); assert.doesNotMatch(phrase(ox, 'anion', 2, 1), /purple|pink|violet/);
  assert.match(phrase(ox, 'anion', 3, 1), /purple solution/, 'the same in the cold: five minutes on, still purple');
  assert.match(phrase(co, 'anion', 0, 1), /effervescence/, 'carbonate: effervescence with dilute acid');
  assert.match(phrase(co, 'anion', 1, 0), /white.*precipitate/, 'CaCl₂: white calcium carbonate');
  assert.match(phrase(co, 'anion', 1, 1), /colourless solution; effervescence/, 'calcium carbonate dissolves in acetic acid, with effervescence');
  assert.match(phrase(co, 'anion', 2, 1), /purple solution/, 'carbonate does not touch warm acidified permanganate');
  /* The others leave it alone, whatever colour their own solution. */
  for (const s of SALTS.filter((x) => x.anion !== 'ox')) {
    const g = ev(s.id).anion.find((grp) => grp[1]?.reagent === 'kmno4'); const last = g.at(-1);
    assert.equal(last.obs.colourless, false, `${s.id}: permanganate stays coloured when warm and acidified (${last.text})`);
  }
  /* The cations, each on its own (the Class XI tests, on the other anions). */
  assert.match(phrase('cucl2', 'cation', 0, 0), /pale blue gelatinous precipitate/); assert.match(phrase('cucl2', 'cation', 1, 1), /deep blue solution/);
  assert.match(phrase('zno32', 'cation', 0, 1), /colourless solution$/, 'zincate'); assert.match(phrase('zno32', 'cation', 2, 0), /white gelatinous precipitate/);
  assert.match(phrase('alno33', 'cation', 0, 1), /colourless solution$/, 'aluminate'); assert.match(phrase('alno33', 'cation', 1, 1), /white gelatinous precipitate/, 'Al(OH)₃ stays in excess ammonia');
  assert.match(phrase('bano32', 'cation', 0, 0), /yellow/); assert.match(phrase('bano32', 'cation', 1, 0), /white/);
  assert.match(phrase('cacl2', 'cation', 1, 0), /colourless solution/, 'Ca²⁺ gives nothing with ammonia'); assert.match(phrase('cacl2', 'cation', 2, 0), /white/);
  assert.match(phrase('fe2so43', 'cation', 0, 0), /reddish-brown gelatinous precipitate/); assert.match(phrase('fe2so43', 'cation', 2, 0), /intense blue/);
  assert.match(phrase('nh42c2o4', 'cation', 0, 0), /ammonia.*litmus turns blue/);
  assert.match(phrase('fe2so43', 'anion', 0, 1), /milky precipitate/, 'sulfate: BaSO₄ not dissolved by HCl'); assert.match(phrase('cucl2', 'anion', 0, 0), /white curdy precipitate/);
  assert.match(phrase('zno32', 'anion', 0, 1), /brown ring/);
  ok.push('oxalate: no effervescence with HCl, a calcium precipitate that stays in acetic acid and dissolves in HCl, colourless with warm acidified permanganate and still purple after five minutes cold; carbonate: effervescence, a calcium precipitate that dissolves in acetic acid with effervescence, permanganate untouched; the other anions leave warm acidified permanganate coloured; every cation has its textbook outcome on its new anion');
}

/* ── 3 · The tests tell all eight salts apart, and the oxalate from the carbonate ────────────────── */
{
  const lines = (s) => { const e = modelEvidence(s); return { cat: e.cation.flat().map((x) => x.text), an: e.anion.flat().map((x) => x.text) }; };
  const all = SALTS.map(lines);
  assert.equal(new Set(all.map((l) => [...l.cat, ...l.an].join('|'))).size, 8, 'all eight signatures differ');
  const strip = (x) => x.replace(/^\d+ (drops?|pinch(es)?) /, '');
  const pair = (a, b) => [...new Set(a.map(strip))].filter((x) => !b.map(strip).includes(x)).length;
  const ox = lines(salt('nh42c2o4')); const co = lines(salt('nh42co3'));
  assert.deepEqual(ox.cat, co.cat, 'the cation evidence of the two ammonium salts is identical');
  const differ = pair(ox.an, co.an);
  assert.ok(differ >= 4, `oxalate and carbonate differ in at least four of the anion observations (${differ})`);
  let weakest = Infinity;
  for (let i = 0; i < 8; i += 1) for (let j = i + 1; j < 8; j += 1) weakest = Math.min(weakest, pair([...all[i].cat, ...all[i].an], [...all[j].cat, ...all[j].an]));
  assert.ok(weakest >= 3, `every pair of salts differs in at least three observations (least: ${weakest})`);
  ok.push(`the standard tests separate all eight salts: every pair differs in at least ${weakest} observations; the two ammonium salts have identical cation evidence and differ in ${differ} anion observations`);
}

/* ── 4 · A systematic student, working from the words in the notebook, identifies every bottle ─── */
{
  const r = student(S); const said = [];
  for (let b = 1; b <= BOTTLES; b += 1) {
    const truth = saltOfBottle(b); const out = r.identify(b);
    assert.equal(out.cation, truth.cation, `bottle ${b}: cation`); assert.equal(out.anion, truth.anion, `bottle ${b}: anion`);
    get().check();
    assert.equal(get().result.both, true, `bottle ${b}: the bench agrees`);
    assert.ok(get().analysis.tests >= 4, `bottle ${b}: ${get().analysis.tests} different tests`);
    assert.equal(get().message.key, 'right');
    assert.ok(get().analysis.notes.length === 0, `bottle ${b}: a careful student gets no notes (${get().analysis.notes})`);
    said.push(`${b}:${out.cation}/${out.anion}`);
    if (truth.anion === 'ox') assert.ok(get().analysis.mn.gone === 1 && get().analysis.mn.proper === 1, 'the oxalate bottle: one permanganate test done as it needs, and it went colourless');
    if (truth.anion === 'co3') assert.ok(get().analysis.fizz >= 1 && get().analysis.mn.tried === 0, 'the carbonate bottle is settled by the acid test before permanganate');
  }
  ok.push(`working from the words in the notebook only — acid on the solid, then warm acidified permanganate, then BaCl₂, AgNO₃ and the brown ring; NaOH, litmus, excess, ammonia, chromate and the flame — a systematic student names both ions of all eight bottles (${said.join(' ')}), each on four or more different tests and with no note on its technique`);
}

/* ── 5 · The permanganate test depends on heat, acid and time ─────────────────────────────────── */
{
  /* Warm and acidified: the first drop goes in seconds, the second at once. */
  fresh('nh42c2o4', 'A'); add('h2so4', 5); heated();
  assert.ok(activeOf(get()).tempC > 94, 'the tube has come to the bath'); add('kmno4', 1);
  assert.match(describe(), /purple/, 'the drop is purple when it goes in');
  const t1 = timeTo(0.01, 120); assert.ok(t1 !== null && t1 > 0.4 && t1 < 30, `the first drop goes colourless in a few seconds at 96 °C (${t1?.toFixed(1)} s)`);
  assert.match(describe(), /colourless/); add('kmno4', 1); const t2 = timeTo(0.01, 120);
  assert.ok(t2 !== null && t2 < t1, `the second drop goes faster than the first: Mn²⁺ catalyses it (${t2?.toFixed(1)} s against ${t1.toFixed(1)} s)`);
  /* Added cold and warmed: it goes as the tube warms. */
  fresh('nh42c2o4', 'B'); add('h2so4', 5); add('kmno4', 1); get().setBath('hot');
  let found = null; for (let i = 0; i < 400; i += 1) { tick(1.5); if (mnLeft() < 0.05) { found = get().elapsed; break; } }
  assert.ok(found !== null && activeOf(get()).tempC < 96, `added cold and the tube put in the bath: it goes colourless on the way up, at ${activeOf(get()).tempC.toFixed(0)} °C`);
  const warmingAt = activeOf(get()).tempC;
  /* Cold: five minutes, nothing. */
  fresh('nh42c2o4', 'C'); add('h2so4', 5); add('kmno4', 1); tick(300);
  assert.ok(mnLeft() > 0.9 && /purple/.test(describe()), `cold, five minutes on: still purple (${(mnLeft() * 100).toFixed(0)} % of the permanganate left)`); const cold5 = mnLeft();
  /* No acid: hot, two minutes, nothing. */
  fresh('nh42c2o4', 'D'); heated(); add('kmno4', 1); tick(120);
  assert.ok(mnLeft() > 0.9, `without acid, boiling-hot for two minutes: the permanganate is still there (${(mnLeft() * 100).toFixed(0)} %)`); const noAcid = mnLeft();
  /* Too soon: just after the drop, the tube is still purple. */
  fresh('nh42c2o4', 'E'); add('h2so4', 5); heated(); add('kmno4', 1); get().record();
  assert.ok(get().log.at(-1).mnLeft > 0.95 && get().log.at(-1).sinceDose < 20, 'recorded the moment it goes in, it is still purple');
  assert.ok(get().analysis.notes.some((n) => /recorded \d+ s after/i.test(n)), `the notebook says it was read too soon: ${get().analysis.notes}`);
  /* The oxalate runs out: more permanganate than the oxalate can reduce stays purple. */
  fresh('nh42c2o4', 'F'); add('h2so4', 5); heated(); add('kmno4', 40); tick(120); const o1 = mnLeft(); add('kmno4', 40); tick(120); const o2 = mnLeft();
  assert.ok(o2 > 0.2, `with more permanganate than the 0.15 mmol of oxalate can take (0.06 mmol) it stays purple: ${(o1 * 100).toFixed(0)} % then ${(o2 * 100).toFixed(0)} % of what was put in`);
  /* Not oxalate: carbonate in acid, hot. */
  fresh('nh42co3', 'A'); add('h2so4', 5); heated(); add('kmno4', 1); tick(120);
  assert.ok(mnLeft() > 0.99, 'carbonate: warm acidified permanganate is untouched'); const carb = mnLeft();
  ok.push(`warm and acidified, the first drop goes colourless in ${t1.toFixed(1)} s at 96 °C and the second in ${t2.toFixed(1)} s (the Mn²⁺ it made catalyses it); put in cold and the tube then warmed, it goes at ${warmingAt.toFixed(0)} °C; cold for five minutes ${(cold5 * 100).toFixed(0)} % is left, with no acid at 96 °C for two minutes ${(noAcid * 100).toFixed(0)} %; read the moment it goes in it is still purple and the notebook says so; more permanganate than the oxalate can take stays purple; on carbonate it is untouched (${(carb * 100).toFixed(1)} %)`);
}
function describe() { return activeOf(get()).obs.colourless ? 'colourless' : `${activeOf(get()).obs.colour.hex} ${(activeOf(get()).content.mmol.MnO4 ?? 0) > 1e-4 ? 'purple' : 'pale'}`; }

/* ── 6 · Carbonate and oxalate by acid and by calcium ───────────────────────────────────────────── */
{
  const pinchAcid = (id) => { fresh(id, 'A', 4); get().tip(); get().toggleDelivery(); add('sample', 1); add('hcl', 20); return { event: activeOf(get()).content.event, lime: tubeOf(get(), 'L').obs.mgPerMl }; };
  const c = pinchAcid('nh42co3'); const o = pinchAcid('nh42c2o4');
  assert.equal(c.event?.kind, 'CO2'); assert.ok(c.lime > 0.5, `carbonate + acid: effervescence, and the lime water goes milky (${c.lime.toFixed(2)} mg/mL of CaCO₃)`);
  assert.ok(!o.event && o.lime < 0.01, 'oxalate + acid: no gas, and the lime water stays clear');
  const calcium = (id) => { fresh(id, 'B', 4); add('cacl2', 10); const first = activeOf(get()).obs.solids.map((s) => s.id); add('acoh', 20); return { first, after: activeOf(get()).obs.solids.map((s) => s.id), event: activeOf(get()).content.event }; };
  const cc = calcium('nh42co3'); const co = calcium('nh42c2o4');
  assert.deepEqual(cc.first, ['CaCO3s']); assert.deepEqual(co.first, ['CaC2O4s']);
  assert.deepEqual(cc.after, [], 'calcium carbonate dissolves in acetic acid'); assert.equal(cc.event?.kind, 'CO2', '… with effervescence');
  assert.deepEqual(co.after, ['CaC2O4s'], 'calcium oxalate stays'); assert.ok(!co.event);
  add('hcl', 40); assert.deepEqual(activeOf(get()).obs.solids, [], 'and dissolves in dilute HCl');
  /* BaCl₂ then HCl does not tell them apart: both white, both dissolve. */
  const ba = (id) => { fresh(id, 'C', 4); add('bacl2', 10); const p = activeOf(get()).obs.solids.length; add('hcl', 20); return [p, activeOf(get()).obs.solids.length]; };
  assert.deepEqual(ba('nh42co3'), [1, 0]); assert.deepEqual(ba('nh42c2o4'), [1, 0]);
  /* Silver nitrate: both white; silver oxalate, like the carbonate and unlike the chloride, dissolves in nitric acid. */
  fresh('nh42c2o4', 'D', 4); add('agno3', 10); add('hno3', 20); add('hno3', 20); assert.ok(activeOf(get()).obs.mgPerMl < 0.3, 'silver oxalate dissolves in excess nitric acid, which silver chloride does not');
  fresh('cucl2', 'D', 4); add('agno3', 10); add('hno3', 20); add('hno3', 20); assert.ok(activeOf(get()).obs.mgPerMl > 0.5, 'silver chloride does not');
  ok.push(`dilute acid on the solid: carbonate effervesces (lime water ${c.lime.toFixed(2)} mg/mL milky), oxalate gives no gas; calcium chloride makes a white precipitate with both, and acetic acid dissolves the carbonate with effervescence and leaves the oxalate (which dilute HCl then dissolves); BaCl₂ and then HCl, which dissolves both, cannot tell them apart; silver oxalate dissolves in nitric acid, silver chloride does not`);
}

/* ── 7 · The notebook and the verdict on a student who skipped the test ───────────────────────── */
{
  const answer = (cation, anion) => { get().setCation(cation); get().setAnion(anion); get().check(); return get().message; };
  const noTrace = (m, word) => assert.ok(!new RegExp(word, 'i').test(`${m.title} ${m.detail}`), `the message does not name ${word}`);
  /* Oxalate, never tested for: named as chloride. */
  fresh('nh42c2o4', 'A'); get().look(); add('naoh', 10); get().record(); get().holdLitmus('red');
  let m = answer('nh4', 'cl'); assert.equal(m.key, 'wrong'); assert.match(m.detail, /Oxalate gives no gas with dilute acid/); assert.match(m.detail, /excludes it|excludes/);
  /* The same words go to a student who is right about a chloride but did not exclude oxalate: nothing in the message depends on the salt. */
  fresh('cucl2', 'A'); get().look(); add('naoh', 10); get().record();
  const m2 = answer('cu2', 'cl'); assert.equal(m2.key, 'right'); assert.match(m2.detail, /Oxalate gives no gas with dilute acid/, 'right, but oxalate was never excluded: told so, whatever the salt');
  /* Permanganate tried cold, and without acid. */
  fresh('nh42c2o4', 'A'); add('h2so4', 5); add('kmno4', 1); tick(30); get().record();
  assert.ok(get().analysis.mn.tried === 1 && get().analysis.mn.proper === 0); assert.match(get().analysis.notes.join(' '), /25 °C: oxalate reduces it only slowly in the cold/);
  get().select('B'); heated(); add('kmno4', 1); tick(60); get().record();
  assert.match(get().analysis.notes.join(' '), /no acid added/ , 'the second permanganate test has no acid'); 
  assert.equal(get().analysis.mn.proper, 0);
  m = answer('nh4', 'so4'); assert.equal(m.key, 'wrong'); assert.match(m.detail, /not done as the test needs: acidified and warm/);
  /* Oxalate by guess. */
  fresh('nh42c2o4', 'A'); get().look();
  m = answer('nh4', 'ox'); assert.equal(m.key, 'right'); assert.match(m.detail, /nothing in your notebook shows it/); assert.match(m.detail, /fewer than four/);
  /* Oxalate named for a carbonate, no permanganate, no effervescence recorded. */
  fresh('nh42co3', 'A'); get().look();
  m = answer('nh4', 'ox'); assert.equal(m.key, 'wrong'); assert.match(m.detail, /What is your evidence for oxalate/); noTrace(m, 'carbonate');
  m = answer('nh4', 'co3'); assert.equal(m.key, 'right'); assert.match(m.detail, /no effervescence with acid/);
  /* Carbonate for an oxalate bottle, with the acid test done properly: no effervescence is in the notebook, and the advice says so. */
  fresh('nh42c2o4', 'A'); get().tip(); add('sample', 1); add('hcl', 20); get().record();
  assert.equal(get().analysis.fizz, 0); m = answer('nh4', 'co3'); assert.match(m.detail, /no effervescence with acid in your notebook/); noTrace(m, 'oxalate');
  /* Permanganate decolourised, but something else may have done it: said oxalate for a salt that is not. */
  const log = [{ kind: 'kmno4', doses: { h2so4: 5, kmno4: 1 }, tempC: 96, observation: 'colourless solution', mnLeft: 0, sinceDose: 60 }];
  const a = analyse(log); assert.deepEqual([a.mn.tried, a.mn.proper, a.mn.gone], [1, 1, 1]);
  assert.match(advice({ analysis: a, answer: { anion: 'ox' }, result: { okA: false } }).join(' '), /permanganate is reduced by more than oxalate/);
  assert.deepEqual(advice({ analysis: a, answer: { anion: 'ox' }, result: { okA: true } }), [], 'a decolourised warm permanganate is evidence enough for oxalate');
  const none = analyse([]); assert.deepEqual(none.notes, []); assert.equal(none.mn.tried, 0);
  ok.push('a student who names sulfate, chloride or nitrate with no permanganate or calcium test is told oxalate is not excluded — the same words whether the salt is oxalate or chloride, so the verdict cannot give it away; permanganate cold, without acid or read too soon is noted in the notebook as it happens; an answer of oxalate or carbonate with nothing in the notebook to show it is told so, right or wrong, and the messages never name the salt');
}

/* ── 8 · The shelf and the notebook the student sees ───────────────────────────────────────────── */
{
  const ids = CFG.reagents.map((r) => r.id);
  assert.ok(ids.includes('kmno4') && ids.includes('acoh'), 'permanganate and acetic acid are on the shelf');
  assert.equal(new Set(ids).size, ids.length); assert.ok(ids.includes('h2so4') && ids.includes('cacl2') && ids.includes('bacl2'));
  const kmno4 = CFG.reagents.find((r) => r.id === 'kmno4'); assert.match(kmno4.formula, /0\.02 M KMnO/, 'the reagent is 0.02 M KMnO₄'); assert.equal(CFG.reagents.find((r) => r.id === 'acoh').formula, '2 M CH₃COOH');
  fresh('nh42c2o4', 'A'); add('h2so4', 5); add('kmno4', 1); get().record();
  const row = get().log.at(-1);
  assert.match(row.test, /5 drops 1 M H₂SO₄ \+ 1 drop 0\.02 M KMnO₄/); assert.equal(row.tube, 'A'); assert.equal(row.kind, 'kmno4');
  ok.push(`the shelf has ${ids.length - 1} reagents including 0.02 M KMnO₄ and acetic acid; the notebook line reads "${row.test}"`);
}

/* ── 9 · Determinism ──────────────────────────────────────────────────────────────────────────── */
{
  const run = () => { fresh('nh42c2o4', 'A'); add('h2so4', 5); heated(); add('kmno4', 1); tick(40); get().record(); add('cacl2', 10); get().record(); return JSON.stringify(get().log.map(({ id, ...r }) => r)); };
  assert.equal(run(), run(), 'the same actions give the same notebook');
  ok.push('the same sequence of actions gives the same notebook, to the last number');
}

void limeWaterTest;
console.log('\nXII-CHE-K01 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
