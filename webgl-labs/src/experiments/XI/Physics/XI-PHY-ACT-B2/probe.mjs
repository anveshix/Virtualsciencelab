/** XI-PHY-ACT-B2 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.select('pair', 'invarBrass'); await kit.option('scale', 'mm05');
  await kit.action('zero'); const cold = await seeScale(kit, 'tip-lens');
  await kit.action('light'); await kit.slider('flame', 100); await kit.eval((s) => s.advance(200)); await kit.frames(2);
  const hot = await seeScale(kit, 'tip-lens'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.deflection - (hot - cold)) <= 0.5, `the deflection recorded (${row.deflection} mm) is what the scale shows (${(hot - cold).toFixed(1)} mm)`);
  kit.check(row.deflection > 12 && row.dT === 100, 'a hundred kelvin bends it well over a centimetre');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/differ by/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
