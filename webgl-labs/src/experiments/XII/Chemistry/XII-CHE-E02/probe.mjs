/** XII-CHE-E02 on a real driver: run a strip and measure it from the picture. */
import { bands } from '../../../../shared/chromatography/physics.js';

const snap = (v) => +(Math.round(v / 0.05) * 0.05).toFixed(2);
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre');
  await kit.action('spot'); await kit.action('hang'); await kit.eval((s) => s.advance(720)); await kit.action('lift'); await kit.action('mark'); await kit.action('dry'); await kit.eval((s) => s.advance(90));
  await kit.option('spray', 'ferrocyanide'); await kit.action('spraynow');
  await kit.frames(3);
  const state = await kit.eval((s) => ({ pencil: s.pencil, spotLine: s.spotLine, strip: s.strip, sample: s.sample, solvent: s.solvent, level: s.level, spotting: s.spotting, runS: s.runS, frontAtLift: s.frontAtLift, outS: s.outS, sprays: s.sprays, smear: s.smear, lidEver: s.lidEver, washS: s.washS }));
  await kit.slider('cursor', snap(state.pencil - state.spotLine)); await kit.action('front');
  const list = bands(state);
  for (const b of list) { await kit.slider('cursor', snap(b.d)); await kit.action('record'); }
  kit.check((await kit.tableRows()) === list.length, `a row for each of the ${list.length} bands`);
  const text = (await kit.text('strip')) ?? '';
  kit.check(list.every((b) => text.includes(b.name)), 'every band is on the strip picture');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/Rf of/.test((await kit.text('results')) ?? ''), 'Rf values and the true ones are shown');
}
