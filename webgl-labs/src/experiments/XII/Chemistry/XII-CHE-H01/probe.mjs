/**
 * Scenario probe for XII-CHE-H01: the functional-group bench through the real interface in a real GL context — look at a bottle, bromine water on hexane (the bromine goes into the layer
 * above the water, nothing has reacted), Tollens' reagent built drop by drop in a tube until the brown oxide dissolves and then warmed to a mirror, a wrong answer and what the notebook
 * says about it, the right one, and the standard tests shown after an attempt.
 */
import { ORDER, BOTTLE_IDS } from './engine/organic.js';

const bottleOf = (id) => ORDER.map((o) => BOTTLE_IDS[o]).indexOf(id) + 1;

export default async function scenario(kit) {
  await kit.option('clock', '30');
  kit.check((await kit.status()) === 'rest', `the bench starts at "rest" (${await kit.status()})`);
  const dose = async (reagent, n) => { await kit.select('reagent', reagent); await kit.slider('drops', n); await kit.action('add'); };

  /* Hexane and bromine water: the colour moves into the hexane. */
  await kit.option('bottle', String(bottleOf('hexane')));
  await kit.action('look-unknown');
  kit.check(/colourless, mobile liquid/.test((await kit.text('look-last')) ?? ''), `looking at the bottle: "${await kit.text('look-last')}"`);
  await kit.option('tube', 'A');
  await dose('br2', 20); await dose('sample', 5); await kit.action('shake');
  await kit.waitFor((s) => s.tubes.find((t) => t.id === 'A').obs.scatter < 0.08, { timeout: 60000, every: 250 });
  kit.check(/above the water/.test((await kit.text('view-layer')) ?? '') && /orange|yellow|brown/.test((await kit.text('view-layer')) ?? ''), `bromine goes into the hexane layer above the water: "${await kit.text('view-layer')}"`);
  kit.check(/pale|colourless|yellow/.test((await kit.text('view-solution')) ?? ''), `and the water below is paler: "${await kit.text('view-solution')}"`);
  await kit.action('record');
  const hex = await kit.eval((s) => s.log.at(-1));
  kit.check(hex.positive === false && hex.faults.length === 0, `read as negative, and run properly: ${hex.note}`);

  /* The bromine water on its own is too strong to sniff. */
  await kit.option('tube', 'B'); await dose('br2', 20); await kit.action('smell');
  kit.check(/too strong to sniff/.test((await kit.eval((s) => s.log.at(-1).observation)) ?? ''), 'smelling bromine water: the notebook says it is too strong to sniff');

  /* Tollens' reagent, made in the tube: silver oxide with a drop of alkali, then ammonia until it has just dissolved. */
  await kit.option('bottle', String(bottleOf('ald')));
  await kit.option('tube', 'D');
  await dose('agno3', 40); await dose('naoh', 1);
  kit.check(/brown/.test((await kit.text('view-precipitate')) ?? ''), `silver nitrate and a drop of alkali: "${await kit.text('view-precipitate')}"`);
  let drops = 0;
  while (/brown/.test((await kit.text('view-precipitate')) ?? '') && drops < 40) { await dose('nh3', 1); drops += 1; }
  kit.check(drops >= 3 && drops <= 20 && /none/.test((await kit.text('view-precipitate')) ?? ''), `ammonia dissolves it in ${drops} drops: "${await kit.text('view-precipitate')}"`);
  await dose('sample', 5); await kit.action('shake');
  await kit.option('plate', '60'); await kit.option('bath', 'hot');
  await kit.waitFor((s) => Boolean(s.tubes.find((t) => t.id === 'D').obs.mirror), { timeout: 240000, every: 500 });
  kit.check(/silver mirror/.test((await kit.text('view-precipitate')) ?? ''), `warmed to 60 °C: "${await kit.text('view-precipitate')}"`);
  await kit.action('record');
  const tol = await kit.eval((s) => s.log.at(-1));
  kit.check(tol.positive === true && tol.faults.length === 0, `Tollens' recorded as positive and conclusive: ${tol.note}`);

  /* A wrong answer on thin evidence, then the right one. */
  await kit.select('answer', 'ketone'); await kit.action('check');
  kit.check(/not correct/.test((await kit.text('verdict')) ?? ''), `ketone for the ethanal bottle: "${await kit.text('verdict')}"`);
  const advice = await kit.eval((s) => `${s.message?.title} ${s.message?.detail}`);
  kit.check(/Tollens/.test(advice) && !/ethanal|aldehyde/i.test(advice), `the advice points at the Tollens’ row and does not name the answer: "${advice}"`);
  await kit.select('answer', 'aldehyde'); await kit.action('check');
  kit.check(/correct/.test((await kit.text('verdict')) ?? '') && !/not correct/.test((await kit.text('verdict')) ?? ''), `the right answer: "${await kit.text('verdict')}"`);
  kit.check((await kit.text('bottles-done')) === '1', `bottles identified: ${await kit.text('bottles-done')}`);

  /* The standard tests, after an attempt. */
  await kit.action('reveal');
  const model = await kit.page.evaluate(() => document.querySelector('[data-probe="model-tests"]')?.textContent ?? '');
  kit.check(/Tollens/.test(model) && /Fehling/.test(model) && /Baeyer/.test(model) && /silver deposits|mirror/.test(model), 'the standard tests list Tollens’, Fehling’s and Baeyer’s with their procedures');
  kit.check((await kit.tableRows()) >= 4, `rows in the notebook table (${await kit.tableRows()})`);
}
