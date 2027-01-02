/** XI-PHY-B06 on a real driver: one reading taken off the picture, then a timed log. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('auto', '0');
  await kit.action('begin'); await kit.eval((s) => s.advance(30)); await kit.frames(2);
  const seen = await seeScale(kit, 'thermometer'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.temp - seen) <= 0.5, `the reading (${row.temp} °C) is what the thermometer shows (${seen.toFixed(1)} °C)`);
  await kit.option('auto', '60'); await kit.eval((s) => s.advance(600)); await kit.frames(2);
  const a = await kit.eval((s) => s.analysis);
  kit.check((await kit.tableRows()) >= 10 && a.k > 0.0012 && a.k < 0.0022, `the timed log gives k = ${a.k.toFixed(5)} s⁻¹`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/loses about/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
