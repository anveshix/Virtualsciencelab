/**
 * Scenario probe for XII-CHE-K01: the oxalate bench through the real interface in a real GL context — an answer with nothing behind it, the permanganate test done cold and then warm
 * (the tube going colourless in the bath, the notebook's note on the first and its count of the second), carbonate against oxalate by acid and by calcium chloride and acetic acid,
 * and a right answer on the evidence.
 */
import { ORDER, SALTS } from './engine/salt.js';

const bottleOf = (id) => ORDER.map((o) => SALTS[o].id).indexOf(id) + 1;

export default async function scenario(kit) {
  await kit.option('clock', '30');
  kit.check((await kit.status()) === 'rest', `the bench starts at "rest" (${await kit.status()})`);
  const dose = async (reagent, n) => { await kit.select('reagent', reagent); await kit.slider('drops', n); await kit.action('add'); };

  /* The oxalate bottle, and an answer with nothing behind it. */
  await kit.option('bottle', String(bottleOf('nh42c2o4')));
  await kit.action('look-salt');
  await kit.select('cation', 'nh4'); await kit.select('anion', 'cl'); await kit.action('check');
  const wrong = await kit.eval((s) => `${s.message?.title} ${s.message?.detail}`);
  kit.check(/anion wrong/.test((await kit.text('verdict')) ?? ''), `an anion named with no test is marked: "${await kit.text('verdict')}"`);
  kit.check(/Oxalate gives no gas with dilute acid/.test(wrong) && !/ammonium oxalate/i.test(wrong), 'and told that oxalate is not excluded, without being named as the answer');

  /* The permanganate test, cold first. */
  await kit.option('tube', 'A');
  await dose('h2so4', 5); await dose('kmno4', 1);
  kit.check(/violet|purple/.test((await kit.text('view-solution')) ?? ''), `acidified permanganate in the original solution: "${await kit.text('view-solution')}"`);
  await kit.action('record');
  kit.check(/0 of 1/.test((await kit.text('perm-rows')) ?? '') && /25 °C|cold/.test((await kit.text('tech-notes')) ?? ''), `cold: the notebook says so — "${await kit.text('tech-notes')}"`);

  /* Then in the bath. */
  await kit.option('bath', 'hot');
  await kit.waitFor((s) => s.tubes.find((t) => t.id === 'A').tempC > 55, { timeout: 120000, every: 250 });
  await kit.waitFor((s) => { const t = s.tubes.find((x) => x.id === 'A'); return (t.content.mmol.MnO4 ?? 0) < 0.05 * (t.doses.kmno4 ?? 1) * 0.001; }, { timeout: 240000, every: 500 });
  kit.check(/colourless/.test((await kit.text('view-solution')) ?? ''), `in the bath the tube goes colourless: "${await kit.text('view-solution')}"`);
  await kit.action('record');
  kit.check(/1 of 2/.test((await kit.text('perm-rows')) ?? '') && /none yet/.test((await kit.text('tech-notes')) ?? ''), `warm and acidified: one test in two done as it needs, and no note — "${await kit.text('perm-rows')}", "${await kit.text('tech-notes')}"`);

  /* Oxalate against carbonate by calcium and acetic acid, on a fresh tube. */
  await kit.option('tube', 'C');
  await dose('cacl2', 10);
  kit.check(/white/.test((await kit.text('view-precipitate')) ?? ''), `calcium chloride: "${await kit.text('view-precipitate')}"`);
  await dose('acoh', 20);
  kit.check(/white/.test((await kit.text('view-precipitate')) ?? '') && !/bubbles/.test((await kit.text('view-gas')) ?? ''), `in acetic acid the calcium oxalate stays and nothing fizzes: "${await kit.text('view-precipitate')}"; gas: "${await kit.text('view-gas')}"`);
  await kit.action('record');

  /* The same two tests on the carbonate: it dissolves, and fizzes. */
  await kit.option('bottle', String(bottleOf('nh42co3')));
  await kit.option('tube', 'C');
  await dose('cacl2', 10); await dose('acoh', 20);
  kit.check(/no precipitate/.test((await kit.text('view-precipitate')) ?? '') && /bubbles/.test((await kit.text('view-gas')) ?? ''), `calcium carbonate in acetic acid: "${await kit.text('view-precipitate')}"; gas: "${await kit.text('view-gas')}"`);

  /* Back to the oxalate bottle: the right answer, on the evidence. */
  await kit.option('bottle', String(bottleOf('nh42c2o4')));
  await kit.select('cation', 'nh4'); await kit.select('anion', 'ox'); await kit.action('check');
  kit.check(/both correct/.test((await kit.text('verdict')) ?? ''), `the right one: "${await kit.text('verdict')}"`);
  await kit.action('reveal');
  kit.check((await kit.eval((s) => s.revealed)) === true, 'after an attempt the standard tests can be shown');
  const model = await kit.page.evaluate(() => document.querySelector('[data-probe="model-tests"]')?.textContent ?? '');
  kit.check(/permanganate|KMnO/i.test(model) && /still purple|purple solution/.test(model) && /no effervescence/.test(model), 'the standard tests show the warm and the cold permanganate and the acid test');
  kit.check((await kit.tableRows()) >= 4, `readings in the notebook (${await kit.tableRows()})`);
}
