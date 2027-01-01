/** XI-PHY-B07 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('solid', 'copper'); await kit.option('we', 'true');
  await kit.action('again'); await kit.action('nwater'); await kit.action('heat'); await kit.eval((s) => s.advance(600)); await kit.frames(2);
  const seen = await seeScale(kit, 'heater-lens'); await kit.action('move');
  await kit.eval((s) => s.advance(70)); await kit.frames(2);
  const t = await seeScale(kit, 'water-lens'); await kit.action('nhigh'); await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.t2 - seen) <= 0.5 && Math.abs(row.tf - t) <= 0.15, `what is recorded is what the thermometers show (θ₂ ${row.t2}, θ ${row.tf})`);
  kit.check(Math.abs(row.s - 385) < 40, `copper's specific heat comes out ${row.s} J/kg/K`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/specific heat capacity of/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
