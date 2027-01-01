/** XI-PHY-B03 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('move', 'slowly');
  await kit.action('baro'); await kit.slider('limb', 90); await kit.eval((s) => s.advance(20)); await kit.action('wait');
  const closed = await seeScale(kit, 'closed-lens'); const open = await seeScale(kit, 'open-lens');
  await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.h - (open - closed)) < 0.2, `the level difference in the picture (${(open - closed).toFixed(1)} cm) is what was recorded (${row.h} cm)`);
  kit.check(open > closed + 15, 'with the open limb raised its mercury stands well above');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/barometer stood/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
