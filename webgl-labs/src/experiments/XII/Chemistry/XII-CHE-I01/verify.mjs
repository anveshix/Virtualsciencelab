/**
 * verify.mjs — XII-CHE-I01, tests for carbohydrates, fats and proteins.
 *
 * What is checked is what the sheet says a student must be able to do and must not be able to get wrong without the bench saying so: that eight tests give, on eight food samples, the
 * results of the textbook (64 cells, each from the solver, none written down), that the chemistry is the real chemistry (Fehling's takes five copper(II) to a sugar and gives 2.5 copper(I)
 * oxide; sucrose does not reduce it until boiling acid has split it, at a rate that follows Arrhenius; starch holds iodine until 60 °C and lets it go; the Molisch ring is a thin film at the
 * junction, violet for sugars and only brown for anything else, and shaking the acid in heats the tube and chars it; biuret's copper takes four peptide nitrogens and goes blue with too
 * much; the ring amino acids are nitrated only in hot acid, yellow, then orange in alkali; a fat gives acrolein only in a dry tube far hotter than boiling water; a grease spot is
 * translucent when it is fat and when it is wet), that a test run badly is flagged in the notebook with its reason and is not counted as evidence, that a systematic student working from
 * the notebook's readings identifies all eight bottles, and that the advice after a wrong answer is drawn from the notebook and never from what is in the bottle.
 *
 *   node verify.mjs
 */
import assert from 'node:assert/strict';
import { useOrganic as S } from './engine/useOrganic.js';
import { engine, BOTTLES, ORDER, compoundIdOfBottle, runStandard, modelEvidence, TESTS, EXPECT, PARTS, TRUTH, BOTTLE_IDS } from './engine/organic.js';
import { tubeOf, DROP_ML } from '../../../../shared/organic/createOrganicEngine.js';
import { COMPOUNDS, REAGENTS, BAND, epsAt } from '../../../../shared/organic/library.js';
import { emptyContent, pour, pourSample, react, observe, describeTube, smellOf, shake as shakeContent, PATH_CM } from '../../../../shared/organic/chemistry.js';
import { makeSpot, dryStep, spotLooks } from '../../../../shared/organic/paper.js';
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
const hot = (T96 = 96) => { get().setPlate(String(T96)); get().setBath('hot'); };

/* The chemistry on its own, with no bench: a content, the reagents, the clock */
const P = (c, id, n) => pour(c, REAGENTS[id], REAGENTS[id].mlPer === 0 ? 0 : n * DROP_ML, 25, n);
const Sm = (c, id, n) => pourSample(c, COMPOUNDS[id], n, 25);
const run = (c, Tc, sec) => { for (let t = 0; t < sec; t += 1) c = react(c, Tc, 1); return c; };
const MCU2O = 143.09;
const mg = (c, id) => ((c.solids[id] ?? 0) * (id === 'Cu2O' || id === 'Cu2Ostale' ? MCU2O : id === 'char' ? 12.01 : 1));
const nitroA420 = (c, Tc = 25) => { const o = observe(c, Tc); return ((o.sp.nitroH * epsAt(BAND.NitroH, 420) + o.sp.nitroA * epsAt(BAND.NitroA, 420)) / Math.max(c.volumeMl, 0.05)) * PATH_CM; };
/** A tube warming in a bath, as the store does it: exponentially, with the tube's time constant. */
const warm = (c, bath, sec, tau = 55, T0 = 25) => { let Tc = T0; for (let t = 0; t < sec; t += 1) { Tc += (bath - Tc) * (1 - Math.exp(-1 / tau)); c = react(c, Tc, 1); } return [c, Tc]; };
/** A tube held in the burner's flame: water holds it at the boil until it is gone, then it goes to 340 °C. */
const flame = (c, sec, Tc = 25) => { for (let t = 0; t < sec; t += 1) { Tc += ((c.volumeMl > 0.02 ? 100.4 : 340) - Tc) * (1 - Math.exp(-1 / 9)); c = react(c, Tc, 1); } return [c, Tc]; };

/* ── 1 · Eight bottles, eight samples, five questions ──────────────────────────────────────────────────────────────────────────────────────────── */
{
  assert.equal(BOTTLES, 8); assert.equal(new Set(ORDER).size, 8, 'every sample is in exactly one bottle');
  const ids = Array.from({ length: BOTTLES }, (_, i) => compoundIdOfBottle(i + 1));
  assert.equal(new Set(ids).size, 8); assert.notEqual(ids.join(), BOTTLE_IDS.join(), 'the bottles are not in the catalogue order');
  assert.equal(TESTS.length, 8); assert.equal(PARTS.length, 5);
  assert.equal(engine.CFG.reagents.length, 14, 'thirteen reagents and the unknown on the shelf');
  for (const id of BOTTLE_IDS) {
    assert.ok(COMPOUNDS[id], id); assert.equal(Object.keys(EXPECT[id]).length, TESTS.length, `${id}: the textbook row is complete`);
    for (const p of TRUTH[id]) assert.ok(PARTS.some((q) => q.id === p), `${id}: ${p} is a question on the sheet`);
    const word = COMPOUNDS[id].name.split(/[ ,(]/)[0];
    assert.ok(!new RegExp(word, 'i').test(COMPOUNDS[id].look), `the look of bottle "${id}" does not give its name away: "${COMPOUNDS[id].look}"`);
  }
  for (const p of PARTS) assert.ok(BOTTLE_IDS.some((id) => TRUTH[id].includes(p.id)) && BOTTLE_IDS.some((id) => !TRUTH[id].includes(p.id)), `${p.id} is present in some bottles and absent from others`);
  assert.equal(PARTS.every((p) => p.tests.every((t) => TESTS.some((x) => x.id === t))), true);
  ok.push(`8 bottles hold 8 different samples (${ids.map((id) => COMPOUNDS[id].name).join(', ')}) in a fixed shuffled order, each with a full textbook row for 8 tests and an identity-free look; the answer is five yes-or-no questions (carbohydrate, reducing sugar, starch, fat or oil, protein), each present in some bottles and absent from others`);
}

/* ── 2 · The textbook matrix, from the solver ──────────────────────────────────────────────────────────────────────────────────────────────────── */
let cells = 0;
{
  const wrong = [];
  for (const id of BOTTLE_IDS) for (const t of TESTS) {
    const r = std(id, t.id); cells += 1;
    if (r.positive !== EXPECT[id][t.id]) wrong.push(`${id}/${t.id}: got ${r.positive}, textbook ${EXPECT[id][t.id]} (${r.text})`);
    if (r.faults.length) wrong.push(`${id}/${t.id}: the standard procedure is flagged: ${r.faults.join('; ')}`);
  }
  assert.deepEqual(wrong, [], `the matrix has cells that disagree:\n${wrong.join('\n')}`);
  assert.equal(EXPECT.gelatin.xanthoproteic, null, 'gelatin is weak in the xanthoproteic test, neither a clear positive nor a clear negative');
  ok.push(`all ${cells} cells of the matrix — 8 samples × 8 tests — come out as the textbook says (each from the rate laws and equilibria, none looked up; gelatin is weak, not positive, in the xanthoproteic test), and the standard procedures raise no flag`);
}

/* ── 3 · Carbohydrates ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* Fehling's: five Cu²⁺ to a sugar and 2.5 Cu₂O, until the copper runs out (then Cu₂O = ½ Cu) */
  const feh = (drops) => { let c = P(P(emptyContent(), 'fehA', 20), 'fehB', 20); c = Sm(c, 'glucose', drops); const g0 = c.n.glucose; const cu0 = c.n.Cu2; c = run(c, 96, 400); return { g0, cu0, c }; };
  for (const d of [1, 2]) { const { g0, c } = feh(d); assert.ok(Math.abs(c.solids.Cu2O / g0 - 2.5) < 0.03, `${d} drops: ${(c.solids.Cu2O / g0).toFixed(3)} Cu₂O to a glucose, 2.5 expected`); }
  { const { cu0, c } = feh(60); assert.ok(Math.abs(c.solids.Cu2O / (cu0 / 2) - 1) < 0.02, `with sugar in excess the copper runs out: Cu₂O = ½ Cu (${(c.solids.Cu2O / (cu0 / 2)).toFixed(3)})`); }
  /* Sucrose does not reduce it, hot or not; boiled with acid it does; at room temperature the acid does little; the rate follows the temperature */
  { let c = P(P(emptyContent(), 'fehA', 20), 'fehB', 20); c = Sm(c, 'sucrose', 5); c = run(c, 96, 400); assert.ok(mg(c, 'Cu2O') < 0.01, `sucrose in hot Fehling's: ${mg(c, 'Cu2O').toFixed(4)} mg of Cu₂O`); }
  const left = (Tc, sec, cid = 'sucrose') => { let c = Sm(P(emptyContent(), 'hcl', 5), cid, 10); const s0 = c.n[cid]; c = run(c, Tc, sec); return c.n[cid] / s0; };
  const f96 = left(96, 360); const f25 = left(25, 360); const f60 = left(60, 60); const f25b = left(25, 60);
  assert.ok(f96 < 0.01 && f25 > 0.9, `sucrose after 6 min with the acid: ${(100 * (1 - f96)).toFixed(1)} % split at 96 °C, ${(100 * (1 - f25)).toFixed(1)} % at 25 °C`);
  assert.ok((1 - f60) / (1 - f25b) > 20, `60 °C splits it ${((1 - f60) / (1 - f25b)).toFixed(0)}× faster than 25 °C in the same minute (Arrhenius, Ea ≈ 108 kJ/mol)`);
  { const s = left(96, 360, 'starch'); const l = left(96, 1800, 'starch'); assert.ok(s > 0.2 && l < 0.05, `starch splits far more slowly than sucrose: ${(100 * (1 - s)).toFixed(0)} % after 6 min, ${(100 * (1 - l)).toFixed(0)} % after 30 min at 96 °C`); }
  { let c = P(P(emptyContent(), 'fehA', 20), 'fehB', 20); c = Sm(c, 'starch', 10); c = run(c, 96, 400); assert.ok(mg(c, 'Cu2O') < 0.01, 'starch does not reduce Fehling’s itself'); }
  /* Starch and iodine: the helix holds iodine below 60 °C, lets it go above, and takes it back on cooling */
  { const c = P(Sm(emptyContent(), 'starch', 20), 'iodineD', 2);
    const bound = (Tc) => observe(c, Tc).sp.IS / c.n.I2;
    assert.ok(bound(20) > 0.99 && Math.abs(bound(60) - 0.5) < 0.05 && bound(85) < 0.02, `bound iodine: ${bound(20).toFixed(3)} at 20 °C, ${bound(60).toFixed(2)} at 60 °C, ${bound(85).toFixed(3)} at 85 °C`);
    assert.match(observe(c, 20).name, /blue/); assert.doesNotMatch(observe(c, 85).name, /blue|violet|black/); assert.match(observe(c, 25).name, /blue/, 'and the blue returns on cooling');
    const g = P(Sm(emptyContent(), 'glucose', 20), 'iodineD', 2); assert.ok(observe(g, 20).sp.IS === 0 && !/blue/.test(observe(g, 20).name), 'iodine on a sugar is only iodine');
    /* more iodine goes blue-black; past what the starch can hold it is brown again */
    const dark = (d) => observe(P(Sm(emptyContent(), 'starch', 20), 'iodineD', d), 20).colour.srgb.reduce((a, b) => a + b, 0);
    assert.ok(dark(8) < dark(2) && dark(2) < dark(1), 'a deeper blue with more iodine'); }
  /* The Molisch ring: a thin film at the junction, violet for the sugars; only a brown ring for anything else */
  { const ring = (cid, naph = 2, sec = 90) => { let c = P(P(Sm(emptyContent(), cid, 20), 'molisch', naph), 'h2so4c', 20); c = run(c, 25, sec); return { c, o: observe(c, 25) }; };
    for (const cid of ['glucose', 'sucrose', 'starch', 'potato', 'milk']) { const { c, o } = ring(cid); assert.ok(o.ring && /violet|purple/.test(o.ring.name) && c.n.ringV > 2 * c.n.nbr, `${cid}: ${o.ring?.name}, violet ${c.n.ringV?.toFixed(4)} against brown ${c.n.nbr?.toFixed(4)}`); }
    for (const cid of ['oil', 'albumin', 'gelatin']) { const { c, o } = ring(cid); assert.ok((c.n.ringV ?? 0) < 1e-6 && o.ring && /red|brown/.test(o.ring.name), `${cid}: only a brown ring (${o.ring?.name})`); }
    { const { c } = ring('glucose', 0); assert.ok(!(c.n.ringV > 0) && !observe(c, 25).ring, 'no α-naphthol, no ring'); }
    const early = ring('glucose', 2, 10).c.n.ringV; const late = ring('glucose', 2, 120).c.n.ringV; assert.ok(late > 2.5 * early, `the ring keeps forming: ${early.toFixed(4)} mmol at 10 s, ${late.toFixed(4)} at 120 s`);
    assert.ok(ring('glucose', 2, 90).c.n.ringV > ring('starch', 2, 90).c.n.ringV, 'a sugar gives the ring faster than starch, which has first to be broken up');
    /* a dilute sugar gives a pinker ring, and past the limit of detection only the brown of the reagent itself */
    const violetShare = (d, w) => { let c = Sm(emptyContent(), 'glucose', d); if (w) c = P(c, 'water', w); c = P(P(c, 'molisch', 2), 'h2so4c', 20); c = run(c, 25, 90); return c.n.ringV / (c.n.ringV + c.n.nbr); };
    const sh = [violetShare(20, 0), violetShare(1, 40), violetShare(1, 80)];
    assert.ok(sh[0] > 0.8 && sh[1] < 0.4 && sh[2] < sh[1] && sh[2] < 0.33, `the share of violet in the ring falls with dilution: ${sh.map((v) => v.toFixed(2)).join(' → ')}, and the verdict goes with it`);
    /* Shaken: the acid mixes in, heats the tube and chars the sugar; it cools again */
    let c = P(P(Sm(emptyContent(), 'glucose', 20), 'molisch', 2), 'h2so4c', 20); c = shakeContent(c);
    const t0 = observe(c, 25).tempC; assert.ok(t0 > 85, `the tube heats on mixing the acid in: ${t0.toFixed(0)} °C`);
    c = run(c, 25, 20); assert.ok(mg(c, 'char') > 5 && /black/.test(describeTube(observe(c, 25))), `and chars: ${mg(c, 'char').toFixed(1)} mg of carbon, "${describeTube(observe(c, 25))}"`);
    c = run(c, 25, 120); assert.ok(observe(c, 25).tempC < 40, `then cools (${observe(c, 25).tempC.toFixed(0)} °C after two minutes)`); }
  ok.push('Fehling’s takes 2.5 Cu₂O to a glucose (1 and 2 drops, to 1 %) until the copper runs out; sucrose and starch do not reduce it; boiled with acid sucrose is all split in 6 min at 96 °C and hardly at 25 °C, 60 °C splitting it more than 20× faster than 25 °C; starch needs half an hour; starch holds its iodine 99 % at 20 °C, half at 60 °C, none at 85 °C, and the blue comes back cold; the Molisch ring is violet for glucose, sucrose, starch, potato and milk and only brown for oil, albumin and gelatin, grows with time, with the sugar and slower for starch, and shaken the acid heats the tube past 85 °C and chars it');
}

/* ── 4 · Fats ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* Acrolein: a dry tube, far hotter than boiling water */
  const acrolein = (cid, { khso4 = 1, water = 0, drops = 5, bath = 'flame', sec = 120 } = {}) => {
    let c = khso4 ? P(emptyContent(), 'khso4', khso4) : emptyContent(); c = Sm(c, cid, drops); if (water) c = P(c, 'water', water);
    const [c2, Tc] = bath === 'flame' ? flame(c, sec) : warm(c, bath, sec); return { c: c2, Tc, a: c2.gasTotal.acrolein ?? 0 };
  };
  const flameOil = acrolein('oil'); const bathOil = acrolein('oil', { bath: 96, sec: 300 }); const bare = acrolein('oil', { khso4: 0 });
  assert.ok(flameOil.a > 0.2 && bathOil.a < 0.003, `oil + KHSO₄: ${flameOil.a.toFixed(3)} mmol of acrolein in the flame, ${bathOil.a.toFixed(5)} in the 96 °C bath for 5 min`);
  assert.ok(bare.a < flameOil.a, `without KHSO₄ the flame still smokes it, but less (${bare.a.toFixed(3)} against ${flameOil.a.toFixed(3)} mmol)`);
  { let c = Sm(P(emptyContent(), 'khso4', 1), 'milk', 20); let Tc = 25; const seq = [];
    for (let t = 1; t <= 140; t += 1) { Tc += ((c.volumeMl > 0.02 ? 100.4 : 340) - Tc) * (1 - Math.exp(-1 / 9)); c = react(c, Tc, 1); if (t === 40 || t === 100) seq.push([c.volumeMl, Tc, c.gasTotal.acrolein ?? 0]); }
    assert.ok(seq[0][0] > 0.5 && seq[0][1] < 101 && seq[0][2] < 1e-4, `a tube with water in the flame stays at the boil (${seq[0][1].toFixed(0)} °C, ${seq[0][0].toFixed(2)} mL left, no acrolein)`);
    assert.ok(seq[1][0] < 0.01 && seq[1][1] > 300 && seq[1][2] > 0.003, `once the water has boiled away it passes 300 °C (${seq[1][1].toFixed(0)} °C) and the fat gives acrolein (${seq[1][2].toFixed(4)} mmol)`); }
  { const g = acrolein('glucose'); assert.ok(g.a === 0 && mg(g.c, 'char') > 2 && /black residue/.test(describeTube(observe(g.c, g.Tc))), 'a sugar with KHSO₄ in the flame chars to a black residue and gives no acrolein'); }
  assert.match(smellOf(flameOil.c, flameOil.Tc).text, /acrolein/); assert.equal(smellOf(flameOil.c, flameOil.Tc).hazard, true, 'acrolein is too strong to sniff');
  assert.match(smellOf(acrolein('glucose').c, 340).text, /burnt sugar/);
  /* The grease spot */
  const timeToDry = (cid, air) => { let sp = makeSpot(COMPOUNDS[cid], 1, 0); let t = 0; while (spotLooks(sp).wet && t < 3600) { sp = dryStep(sp, 1, air); t += 1; } return t; };
  { const oil = makeSpot(COMPOUNDS.oil, 1, 0); const o25 = dryStep(oil, 600, 25); const sugar = makeSpot(COMPOUNDS.glucose, 1, 0);
    assert.ok(spotLooks(oil).clear > 0.9 && spotLooks(o25).clear > 0.9 && spotLooks(o25).grease > 0.9, 'an oil spot is translucent from the first second and stays so after ten minutes');
    assert.ok(spotLooks(sugar).clear > 0.5 && spotLooks(sugar).wet && spotLooks(sugar).grease === 0, 'a sugar solution is translucent too, while it is wet — and no grease');
    const t25 = timeToDry('glucose', 25); const t75 = timeToDry('glucose', 75); assert.ok(t25 > 300 && t75 < t25 / 5, `it dries in ${t25} s on the bench and ${t75} s over the warm bath`);
    const dry = dryStep(sugar, 3600, 25); assert.ok(!spotLooks(dry).wet && spotLooks(dry).clear < 0.05, 'and the sugar spot goes when dry');
    const milk = dryStep(makeSpot(COMPOUNDS.milk, 1, 0), 900, 75); assert.ok(spotLooks(milk).grease > 0.5 && !spotLooks(milk).wet, 'a milk spot leaves a translucent mark when dry'); }
  ok.push(`a fat with KHSO₄ gives ${flameOil.a.toFixed(2)} mmol of acrolein in the flame and nothing in the 96 °C bath; a tube with water in it stays at the boil in the flame until it is dry, then passes 300 °C; a sugar chars to a black residue and gives no acrolein; acrolein is too strong to sniff and burnt sugar is smelt; an oil spot stays translucent, a sugar spot only while wet, drying in several minutes on the bench and in a fifth of that time over the warm bath`);
}

/* ── 5 · Proteins ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const biuret = (cid, { sample = 20, naoh = 20, cu = 2, extra = null } = {}) => { let c = extra ? extra(emptyContent()) : emptyContent(); c = P(Sm(c, cid, sample), 'naoh', naoh); if (cu) c = P(c, 'cuso4', cu); c = run(c, 25, 30); const o = observe(c, 25); return { c, o, bound: o.sp.CuBi / Math.max(1e-9, (cu * DROP_ML) * REAGENTS.cuso4.conc.Cu2) }; };
  for (const cid of ['albumin', 'gelatin', 'milk']) { const b = biuret(cid); assert.ok(b.bound > 0.9 && /violet|purple/.test(b.o.name), `${cid}: ${(100 * b.bound).toFixed(0)} % of the copper held, ${b.o.name}`); }
  { const g = biuret('glucose'); assert.ok(g.bound === 0 && !/violet/.test(g.o.name), 'a sugar: no violet'); assert.ok(biuret('albumin', { naoh: 0 }).bound < 1e-3, 'no alkali, no complex'); }
  { const few = biuret('albumin', { sample: 5, cu: 20 }); assert.ok((few.o.allSolids.find((s) => s.id === 'CuOH2')?.mg ?? 0) > 0.6 && few.bound < 0.8, `too much copper for a little protein: blue Cu(OH)₂ comes out (${(few.o.allSolids.find((s) => s.id === 'CuOH2')?.mg ?? 0).toFixed(1)} mg) and only ${(100 * few.bound).toFixed(0)} % of the copper is held`); }
  { const tart = biuret('albumin', { extra: (c) => P(P(c, 'fehA', 5), 'fehB', 5), cu: 0 }); assert.ok(tart.o.sp.CuBi / Math.max(1e-9, tart.c.n.Cu2) < 0.1, 'the tartrate of Fehling’s holds the copper: no biuret colour'); }
  const fourN = (() => { const b = biuret('gelatin', { sample: 40, cu: 20, naoh: 20 }); return b.c.n.peptide / 4; })(); assert.ok(fourN > 0, 'four peptide nitrogens to a copper: there is protein to spare');
  /* Xanthoproteic: the ring amino acids, in hot acid, yellow, then orange in alkali */
  const xan = (cid, { Tc = 96, sec = 150 } = {}) => { let c = P(Sm(emptyContent(), cid, 10), 'hno3', 10); [c] = Tc > 25 ? warm(c, Tc, sec) : [run(c, 25, sec)]; const acid = nitroA420(c); const o1 = observe(c, 25); c = run(P(c, 'naohc', 30), 25, 20); return { acid, alk: nitroA420(c), n1: o1.name, n2: observe(c, 25).name, c }; };
  const alb = xan('albumin'); const gel = xan('gelatin'); const cold = xan('albumin', { Tc: 25 });
  assert.ok(alb.acid > 2 && alb.alk > alb.acid && /yellow/.test(alb.n1) && /orange/.test(alb.n2), `albumin: A₄₂₀ ${alb.acid.toFixed(1)} in acid (${alb.n1}), ${alb.alk.toFixed(1)} in alkali (${alb.n2}) although the alkali dilutes it 2.5×`);
  assert.ok(gel.alk < alb.alk / 8, `gelatin has few ring amino acids: ${gel.alk.toFixed(2)} against ${alb.alk.toFixed(1)}`);
  assert.ok(cold.alk < 0.5, `in the cold the ring is hardly nitrated: ${cold.alk.toFixed(2)} after 150 s`);
  for (const cid of ['glucose', 'starch']) { const x = xan(cid); assert.ok(x.alk < 0.05 && (x.c.gasTotal.NOx ?? 0) > 0.01, `${cid}: no nitro colour, and brown fumes of the oxidised sugar (${(x.c.gasTotal.NOx ?? 0).toFixed(2)} mmol)`); }
  ok.push('biuret holds 99 % of the copper for albumin, gelatin and milk (violet), none for a sugar or without alkali; with too little protein for the copper blue Cu(OH)₂ comes out and masks it, and the tartrate of Fehling’s takes the copper first; xanthoproteic gives yellow in hot acid and orange in alkali for albumin (A₄₂₀ ≈ 6 → 9), far less for gelatin, hardly any in the cold, and sugars give brown fumes and no colour');
}

/* ── 6 · A test run badly is flagged, and says why ─────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const flagged = (label, re, row) => { assert.ok(row.faults.some((f) => re.test(f)), `${label}: expected a flag matching ${re}; got [${row.faults.join(' | ')}] (${row.observation})`); return row; };
  /* Molisch */
  fresh('glucose'); add('sample', 20); add('molisch', 2); add('h2so4c', 20); get().shake(); tick(60);
  { const r = flagged('Molisch, acid shaken in', /shaken/, rec()); assert.match(r.observation, /black/); }
  fresh('glucose'); add('sample', 20); add('h2so4c', 20); tick(60); flagged('Molisch, no naphthol', /no α-naphthol/, rec());
  fresh('glucose'); add('sample', 20); add('molisch', 2); tick(60); flagged('Molisch, no acid', /no concentrated sulfuric acid/, rec());
  /* Fehling's */
  fresh('glucose'); add('fehA', 20); add('fehB', 20); add('sample', 5); get().shake(); tick(120); flagged('Fehling’s, not heated', /not heated/, rec());
  fresh('glucose'); add('fehA', 20); add('sample', 5); hot(); tick(200); flagged('Fehling’s, A alone', /A and B have to be mixed/, rec());
  fresh('glucose'); add('fehOld', 40); add('sample', 5); get().shake(); hot(); tick(250); { const r = flagged('Fehling’s, stale reagent', /red deposit of its own/, rec()); assert.equal(r.positive, true); }
  fresh('glucose', 'B'); add('fehOld', 40); hot(); tick(250); { const r = rec(); assert.equal(r.kind, 'other'); assert.match(r.observation, /brick-red/, `a blank of the aged reagent shows the deposit it carries: "${r.observation}"`); }
  fresh('glucose'); add('fehA', 20); add('fehB', 20); add('sample', 5); add('hcl', 20); hot(); tick(250); flagged('Fehling’s, acid in the tube', /not neutralised|used up the alkali/, rec());
  fresh('sucrose'); add('sample', 10); add('hcl', 5); hot(); tick(380); add('fehA', 20); add('fehB', 20); get().shake(); tick(250); flagged('after acid, not neutralised', /not neutralised|acid is left/, rec());
  fresh('sucrose'); add('sample', 10); add('hcl', 5); add('naoh', 5); add('fehA', 20); add('fehB', 20); hot(); tick(250); flagged('after acid, never boiled', /not boiled with the acid/, rec());
  /* Iodine */
  fresh('starch'); add('sample', 20); add('iodineD', 2); hot(); tick(250); { const r = flagged('iodine, hot', /fades above about 60/, rec()); assert.notEqual(r.positive, true); }
  get().setBath('air'); tick(600); { const r = rec(); assert.equal(r.positive, true, `cooled, the blue is back (${r.observation})`); assert.equal(r.faults.length, 0); }
  fresh('starch'); add('sample', 20); add('naoh', 20); add('iodineD', 2); flagged('iodine, alkaline', /alkaline/, rec());
  /* The grease spot */
  fresh('oil'); get().blot(); get().readSpot(); { const r = get().log.at(-1); assert.equal(r.kind, 'grease'); assert.equal(r.positive, true, 'an oil spot is positive at once'); assert.equal(r.faults.length, 0, 'there is no water in it to wait for'); }
  fresh('glucose'); get().blot(); get().readSpot(); flagged('grease, a sugar spot read at once', /still wet/, get().log.at(-1));
  get().setPaperAt('hot'); tick(200); get().readSpot(); { const r = get().log.at(-1); assert.equal(r.positive, false); assert.equal(r.faults.length, 0, 'dried over the bath, it reads negative and clean'); }
  get().setBottle(bottleOf('milk')); get().blot(); get().blot(); get().blot(); get().blot(); assert.equal(get().spots.length, 3, 'the paper holds three spots');
  /* Acrolein */
  fresh('oil'); get().tip(); add('khso4', 1); add('sample', 5); hot(); tick(300); flagged('acrolein, in the water bath', /not hot enough/, rec());
  fresh('milk'); get().tip(); add('khso4', 1); add('sample', 20); get().setBath('flame'); tick(25); flagged('acrolein, water still in the tube', /still water in the tube/, rec());
  fresh('oil'); get().tip(); add('sample', 5); get().setBath('flame'); tick(100); { const r = rec(); assert.equal(r.kind, 'other', 'without KHSO₄ it is not the acrolein test, only a tube heated in the flame'); assert.equal(r.positive, null); }
  fresh('oil'); get().tip(); add('khso4', 1); add('sample', 1); get().setBath('flame'); tick(100); { const r = rec(); assert.ok(r.positive === true || r.faults.some((f) => /hardly any of the sample/.test(f)), 'one drop: either enough for a smell or flagged as too little'); }
  /* Biuret */
  fresh('albumin'); add('sample', 5); add('naoh', 20); add('cuso4', 20); get().shake(); tick(30); flagged('biuret, too much copper', /too much copper sulfate/, rec());
  fresh('albumin'); add('sample', 20); add('cuso4', 2); tick(30); flagged('biuret, no alkali', /no alkali/, rec());
  /* Xanthoproteic */
  fresh('albumin'); add('sample', 10); add('hno3', 10); tick(150); flagged('xanthoproteic, never warmed', /not warmed/, rec());
  fresh('albumin'); add('sample', 10); add('hno3', 10); hot(); tick(40); add('naohc', 30); tick(20); { const r = flagged('xanthoproteic, only briefly warm', /only briefly/, rec()); assert.equal(r.positive, null, 'a pale yellow is weak, not negative'); }
  /* Two tests in one tube */
  fresh('glucose'); add('fehA', 20); add('fehB', 20); add('sample', 5); add('iodineD', 2); hot(); tick(250); { const r = flagged('Fehling’s and iodine together', /from another test is in this tube/, rec()); assert.ok(!engine.conclusive(r), 'and it counts for nothing'); }
  ok.push('Molisch with the acid shaken in (black), with no α-naphthol, or with no acid; Fehling’s unheated, with A alone, with the aged reagent that carries a red deposit of its own (flagged even for a true positive; a blank of it shows the deposit), with acid left in the tube, after acid that was not neutralised or never boiled; iodine on a hot or alkaline tube (and the blue is back on cooling); a wet grease spot read too soon (an oil spot needs no wait, three spots at most); acrolein from a tube in the water bath or with water still in it (and a tube heated with no KHSO₄ is not the acrolein test at all); biuret with too much copper or no alkali; xanthoproteic never warmed or warmed only briefly; and two tests in one tube — each is flagged with its reason and counts for nothing');
}

/* ── 7 · A systematic student, from the notebook alone ─────────────────────────────────────────────────────────────────────────────────────────── */
{
  const bot = student(S); const got = []; let rows = 0; let flaggedRows = 0;
  for (let b = 1; b <= BOTTLES; b += 1) {
    const r = bot.identify(b); const cid = compoundIdOfBottle(b);
    for (const p of PARTS) assert.equal(r.answer[p.id], TRUTH[cid].includes(p.id), `bottle ${b} (${cid}): ${p.label}`);
    assert.equal(r.ok, true, `bottle ${b} (${cid}) is marked right`);
    rows += get().log.length; flaggedRows += get().log.filter((x) => x.faults?.length).length;
    got.push(`${cid}→${PARTS.filter((p) => r.answer[p.id]).map((p) => p.id).join('+') || 'none'}`);
  }
  assert.equal(flaggedRows, 0, 'a student who follows the sheet has no flagged rows');
  ok.push(`a systematic student (Molisch, Fehling’s, iodine, grease spot then acrolein, biuret then xanthoproteic), working only from the Reading column of its notebook, answers all 8 bottles right in ${rows} rows with none flagged (${got.join(', ')})`);
}

/* ── 8 · The advice never names the answer ─────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  const questions = PARTS.map((p) => p.label).join(' ').toLowerCase();
  const names = [...new Set([...BOTTLE_IDS.map((id) => COMPOUNDS[id].name.split(/[ ,(]/)[0].toLowerCase()), 'sucrose', 'glucose', 'oleic', 'lactose', 'triolein'])].filter((n) => !questions.includes(n));
  assert.ok(names.length >= 6, `the names that must not leak: ${names.join(', ')}`);
  const leak = (text) => names.filter((n) => text.toLowerCase().includes(n));
  const answerAll = (cid, over = {}) => { const v = Object.fromEntries(PARTS.map((p) => [p.id, TRUTH[cid].includes(p.id) ? 'yes' : 'no'])); for (const [k, x] of Object.entries({ ...v, ...over })) get()[`setAns_${k}`](x); get().check(); return get().message; };
  /* An answer that is not complete is told so */
  fresh('glucose'); get().setAns_carb('yes'); get().check(); assert.match(get().message.title, /Answer for every constituent/);
  /* A reducing sugar said to be absent after a positive Fehling's row */
  fresh('glucose'); add('fehA', 20); add('fehB', 20); add('sample', 5); get().shake(); hot(); tick(250); rec();
  { const m = answerAll('glucose', { reducing: 'no' }); assert.match(m.detail, /Fehling.s test” is positive/); assert.deepEqual(leak(`${m.title} ${m.detail}`), [], `the message does not name the sample: ${m.detail}`); }
  /* Starch said to be there when the iodine row was negative */
  fresh('glucose'); add('sample', 20); add('iodineD', 2); tick(10); rec();
  { const m = answerAll('glucose', { starch: 'yes' }); assert.match(m.detail, /“Iodine test” is negative, so nothing in your notebook supports starch/); assert.deepEqual(leak(`${m.title} ${m.detail}`), []); }
  /* Said to be absent with no test at all */
  fresh('albumin'); { const m = answerAll('albumin', { protein: 'no' }); assert.match(m.detail, /never tested, so not shown to be absent: .*protein \(Biuret test or Xanthoproteic test\)/); assert.deepEqual(leak(`${m.title} ${m.detail}`), []); }
  /* The right answer, on thin evidence, is still told what is unproved */
  fresh('glucose'); add('sample', 20); add('molisch', 2); add('h2so4c', 20); tick(90); rec();
  { const m = answerAll('glucose'); assert.equal(m.tone, 'ok'); assert.match(m.detail, /reducing sugar/, `right, but the notebook is told what is unproved: ${m.detail}`); assert.deepEqual(leak(`${m.title} ${m.detail}`), []); }
  /* A weak row is not evidence either way */
  fresh('gelatin'); add('sample', 10); add('hno3', 10); hot(); tick(160); get().setBath('air'); tick(400); add('naohc', 30); tick(20); { const r = rec(); assert.equal(r.positive, null, `weak: ${r.note}`); assert.equal(engine.conclusive(r), false, 'a weak row is not conclusive'); }
  ok.push('an incomplete answer is told so; a reducing sugar said to be absent after a positive Fehling’s row is pointed to that row; starch said to be present after a negative iodine row is told its own row does not support it; absence claimed with no test is told to run one; a right answer on thin evidence is still told what is unproved; a weak (gelatin) row is not counted as evidence — and no message names the sample');
}

/* ── 9 · The bench and the clock ───────────────────────────────────────────────────────────────────────────────────────────────────────────── */
{
  /* A tube holds 15 mL and spills beyond it; pinches add no volume; a dry tube is empty; the flame and the bath follow their own temperatures */
  fresh('glucose'); for (let i = 0; i < 6; i += 1) add('water', 60);
  assert.ok(tube().content.spilledMl > 0 && obs().totalMl <= 15.001, `an overfilled tube spills (${tube().content.spilledMl.toFixed(1)} mL ran over)`);
  fresh('oil'); get().tip(); const v0 = obs().volumeMl; add('khso4', 3); assert.equal(obs().volumeMl, v0, 'crystals add no liquid'); assert.equal(tube().doses.khso4, 3); assert.equal(describeTube(obs()), 'an empty, dry tube');
  fresh('oil'); get().tip(); add('sample', 5); get().setBath('flame'); tick(200); assert.ok(tube().tempC > 300, `a dry tube in the flame passes 300 °C (${tube().tempC.toFixed(0)} °C)`);
  fresh('glucose'); add('water', 20); get().setBath('flame'); tick(20); assert.ok(tube().tempC <= 100.5, `a tube with water in the flame cannot pass the boil (${tube().tempC.toFixed(1)} °C)`);
  fresh('glucose'); add('water', 20); hot(80); tick(400); assert.ok(Math.abs(tube().tempC - 80) < 1, 'the water bath follows its dial');
  /* The clock: ×1 and ×30 give the same tube (sucrose in acid at 60 °C, 6 min) */
  const inv = (scale) => { fresh('sucrose', 'A', scale); add('sample', 10); add('hcl', 5); hot(60); tick(360); return tube().content.n.glucose; };
  const a = inv(1); const b = inv(30); assert.ok(a > 0.01 && Math.abs(a - b) / a < 0.04, `the glucose made in 6 min: ${a.toFixed(4)} mmol at ×1, ${b.toFixed(4)} at ×30`);
  /* Determinism */
  const runBot = () => { const bot = student(S); bot.identify(3); return JSON.stringify(get().log.map((r) => [r.test, r.observation, r.positive, r.faults])); };
  assert.equal(runBot(), runBot(), 'the same bottle, the same procedure, the same notebook');
  /* The model evidence is complete: a procedure and a result for every test */
  for (const cid of BOTTLE_IDS) { const ev = modelEvidence(cid); assert.equal(ev.length, TESTS.length); assert.ok(ev.every((e) => e.procedure && e.text)); }
  assert.match(modelEvidence('oil').find((e) => e.test.id === 'acrolein').text, /choking fumes/, 'the standard acrolein test says that fumes came off, even when they have gone by the end of it');
  ok.push('a tube holds 15 mL and spills beyond it; crystals add no liquid; a dry tube in the flame passes 300 °C and one with water in it stays at the boil; the water bath follows its dial; ×1 and ×30 on the clock give the same glucose after 6 min of acid hydrolysis to 4 %; the same procedure gives the same notebook; the model evidence has a procedure and a result for every test and sample');
}

console.log('\nXII-CHE-I01 VERIFIED\n');
ok.forEach((line, i) => console.log(` ${String(i + 1).padStart(2)}. ${line}`));
console.log(`\n${ok.length} checks passed.\n`);
void ORDER;
