/** XII-CHE-C03 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre');
  await kit.option('place', 'bath'); await kit.option('stopper', 'stoppered'); await kit.option('where', 'hood');
  await kit.option('lid', 'on'); await kit.option('stir', 'stirring'); await kit.eval((s) => s.advance(150)); await kit.frames(2);
  await kit.action('note'); const start = await seeScale(kit, 'therm-lens');
  await kit.action('add'); await kit.eval((s) => s.advance(30)); await kit.frames(2);
  const end = await seeScale(kit, 'therm-lens'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.finalC - end) <= 0.2, `the final temperature recorded (${row.finalC}) is what the scale shows (${end.toFixed(1)})`);
  kit.check(Math.abs(row.enthalpyKJ - (-1.9)) <= 0.2, `ΔH comes to ${row.enthalpyKJ} kJ/mol, start ${start.toFixed(1)} °C`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/hydrogen-bond/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
