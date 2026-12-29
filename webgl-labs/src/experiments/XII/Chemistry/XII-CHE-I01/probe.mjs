/**
 * Scenario probe for XII-CHE-I01: the biomolecule bench through the real interface in a real GL context — the Molisch ring under a layer of concentrated acid (and the tube heating and
 * blackening when the acid is shaken in), Fehling's on glucose to a brick-red precipitate, the starch–iodine blue and its loss in the heat, the grease spot on filter paper, an oil heated dry
 * with KHSO₄ in the burner's flame (white fumes, a smell too strong to sniff), a five-part answer and what the notebook says about it, and the standard tests shown after an attempt.
 */
import { ORDER, BOTTLE_IDS } from './engine/organic.js';

const bottleOf = (id) => ORDER.map((o) => BOTTLE_IDS[o]).indexOf(id) + 1;
const tubeState = (id) => (s) => s.tubes.find((t) => t.id === id);

export default async function scenario(kit) {
  await kit.option('clock', '30');
  kit.check((await kit.status()) === 'rest', `the bench starts at "rest" (${await kit.status()})`);
  const dose = async (reagent, n) => { await kit.select('reagent', reagent); await kit.slider('drops', n); await kit.action('add'); };

  /* Molisch on a sugar: the acid goes under the water, and a violet ring forms where they meet. */
  await kit.option('bottle', String(bottleOf('glucose')));
  await kit.action('look-unknown');
  kit.check(/colourless/.test((await kit.text('look-last')) ?? ''), `looking at the bottle: "${await kit.text('look-last')}"`);
  await kit.option('tube', 'A');
  await dose('sample', 20); await dose('molisch', 2); await dose('h2so4c', 20);
  kit.check(/below the water/.test((await kit.text('view-layer')) ?? ''), `the concentrated acid lies below the water: "${await kit.text('view-layer')}"`);
  await kit.waitFor((s) => { const r = s.tubes.find((t) => t.id === 'A').obs.ring; return Boolean(r && /violet|purple/.test(r.name)); }, { timeout: 120000, every: 250 });
  kit.check(/violet|purple/.test((await kit.text('view-ring')) ?? ''), `a ring at the junction: "${await kit.text('view-ring')}"`);
  await kit.frames(30);
  await kit.action('record');
  const mol = await kit.eval((s) => s.log.at(-1));
  kit.check(mol.positive === true && mol.faults.length === 0, `Molisch recorded as positive and conclusive: ${mol.note}`);

  /* The same, shaken: the acid mixes in, the tube heats and the sugar chars. */
  await kit.option('tube', 'B');
  await dose('sample', 20); await dose('molisch', 2); await dose('h2so4c', 20); await kit.action('shake');
  const hotT = parseInt((await kit.text('view-temp')) ?? '0', 10);
  kit.check(hotT > 70, `shaking the acid in heats the tube: ${await kit.text('view-temp')}`);
  await kit.waitFor((s) => (s.tubes.find((t) => t.id === 'B').content.solids.char ?? 0) > 0.2, { timeout: 60000, every: 250 });
  kit.check(/black/.test((await kit.text('view-precipitate')) ?? ''), `and it chars: "${await kit.text('view-precipitate')}"`);
  await kit.action('record');
  const shaken = await kit.eval((s) => s.log.at(-1));
  kit.check(shaken.faults.some((f) => /shaken/.test(f)), `the notebook flags it: ${shaken.note}`);

  /* Fehling's: A and B, the sugar, and the boiling water bath. */
  await kit.option('tube', 'C');
  await dose('fehA', 20); await dose('fehB', 20); await dose('sample', 5); await kit.action('shake');
  await kit.option('plate', '96'); await kit.option('bath', 'hot');
  await kit.waitFor((s) => s.tubes.find((t) => t.id === 'C').obs.allSolids.some((x) => x.id === 'Cu2O' && x.mg > 0.8), { timeout: 240000, every: 500 });
  kit.check(/brick-red/.test((await kit.text('view-precipitate')) ?? ''), `heated: "${await kit.text('view-precipitate')}"`);
  await kit.action('record');
  const feh = await kit.eval((s) => s.log.at(-1));
  kit.check(feh.positive === true && feh.faults.length === 0, `Fehling’s recorded as positive and conclusive: ${feh.note}`);

  /* Starch and iodine: deep blue, gone in the heat. */
  await kit.option('bottle', String(bottleOf('starch')));
  await kit.option('tube', 'D');
  await dose('sample', 20); await dose('iodineD', 2);
  kit.check(/blue/.test((await kit.text('view-solution')) ?? ''), `iodine on starch: "${await kit.text('view-solution')}"`);
  await kit.option('bath', 'hot');
  await kit.waitFor((s) => s.tubes.find((t) => t.id === 'D').tempC > 80, { timeout: 240000, every: 500 });
  kit.check(!/blue|violet|black/.test((await kit.text('view-solution')) ?? ''), `in the hot bath the blue goes: "${await kit.text('view-solution')}"`);
  await kit.action('record');
  const iod = await kit.eval((s) => s.log.at(-1));
  kit.check(iod.faults.some((f) => /fades above about 60/.test(f)), `and the notebook says the tube is too hot to read: ${iod.note}`);

  /* The grease spot: a drop of oil on filter paper is translucent from the start and stays so. */
  await kit.option('bottle', String(bottleOf('oil')));
  await kit.action('blot'); await kit.action('read-spot');
  const spot = await kit.eval((s) => s.log.at(-1));
  kit.check(spot.kind === 'grease' && spot.positive === true && spot.faults.length === 0, `the oil spot: ${spot.observation} — ${spot.note}`);
  kit.check(/no drop yet|dry|wet/.test((await kit.text('spot-state')) ?? ''), `the paper reads: "${await kit.text('spot-state')}"`);
  await kit.option('paper-at', 'hot');
  kit.check(/over the water bath/.test((await kit.text('spot-state')) ?? ''), 'and it can be held over the warm bath');

  /* Acrolein: KHSO₄ and the oil in a dry tube in the flame. */
  await kit.option('tube', 'E'); await kit.action('tip');
  await dose('khso4', 1); await dose('sample', 5);
  kit.check(/1 pinch/.test((await kit.text('done-so-far')) ?? '') || /KHSO/.test((await kit.text('done-so-far')) ?? ''), `a pinch of crystals: "${await kit.text('done-so-far')}"`);
  await kit.option('bath', 'flame');
  await kit.waitFor((s) => (s.tubes.find((t) => t.id === 'E').content.gasTotal?.acrolein ?? 0) > 0.003, { timeout: 240000, every: 250 });
  await kit.action('smell');
  kit.check(/too strong to sniff/.test((await kit.text('smell-last')) ?? ''), `smelling it: "${await kit.text('smell-last')}"`);
  await kit.action('record');
  const acr = await kit.eval((s) => s.log.at(-1));
  kit.check(acr.kind === 'acrolein' && acr.positive === true, `the acrolein row: ${acr.note}`);

  /* A five-part answer for the oil bottle, on what the notebook holds. */
  await kit.option('answer-carb', 'no'); await kit.option('answer-reducing', 'no'); await kit.option('answer-starch', 'no');
  await kit.option('answer-fat', 'yes'); await kit.option('answer-protein', 'no');
  kit.check(/fat or oil/.test((await kit.text('your-answer')) ?? ''), `your answer: "${await kit.text('your-answer')}"`);
  await kit.action('check');
  kit.check(/^correct/.test((await kit.text('verdict')) ?? ''), `the verdict: "${await kit.text('verdict')}"`);
  const advice = await kit.eval((s) => `${s.message?.title} ${s.message?.detail}`);
  kit.check(/never tested/.test(advice) && !/olive|triolein|oil bottle/i.test(advice), `right, but what is unproved is said: "${advice}"`);

  /* The standard tests, after an attempt. */
  await kit.action('reveal');
  const model = await kit.page.evaluate(() => document.querySelector('[data-probe="model-tests"]')?.textContent ?? '');
  kit.check(/Molisch/.test(model) && /Biuret/.test(model) && /Xanthoproteic/.test(model) && /Acrolein/.test(model) && /choking fumes/.test(model), 'the standard tests list Molisch, biuret, xanthoproteic and acrolein, with the fumes the oil gave off');
  kit.check((await kit.tableRows()) >= 8, `rows in the notebook table (${await kit.tableRows()})`);
}
