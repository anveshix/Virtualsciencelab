/** XI-PHY-ACT-B3 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('liquid', 'water'); await kit.option('stem', 'wide');
  await kit.action('zero'); const cold = await seeScale(kit, 'level-lens');
  await kit.action('light'); await kit.eval((s) => s.advance(600)); await kit.action('lower'); await kit.eval((s) => s.advance(900)); await kit.frames(2);
  const hot = await seeScale(kit, 'level-lens'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.rise - (hot - cold)) <= 1.5 && row.rise > 80, `the rise recorded (${row.rise} mm) is what the scale shows (${(hot - cold).toFixed(0)} mm)`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/rises with temperature/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
