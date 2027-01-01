/** XI-PHY-ACT-B1 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('wax', 'paraffin'); await kit.option('interval', '60'); await kit.option('stir', 'true');
  await kit.action('begin'); await kit.eval((s) => s.advance(30)); await kit.frames(2);
  const seen = await seeScale(kit, 'thermometer'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.temp - seen) <= 0.5, `the reading (${row.temp} °C) is what the thermometer shows (${seen.toFixed(1)} °C)`);
  await kit.eval((s) => s.advance(2200)); await kit.frames(2);
  const a = await kit.eval((s) => s.analysis);
  kit.check(Math.abs(a.plateau - 58) < 2, `the log finds the plateau at ${a.plateau?.toFixed(1)} °C`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/melts at/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
