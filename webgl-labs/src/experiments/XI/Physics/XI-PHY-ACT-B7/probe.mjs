/** XI-PHY-ACT-B7 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('manometer', 'water');
  await kit.select('throat', 't035'); await kit.action('clear'); await kit.select('valve', '16');
  await kit.eval((s) => s.advance(5)); await kit.action('collect'); await kit.eval((s) => s.advance(11));
  const wide = await seeScale(kit, 'wide-lens'); const narrow = await seeScale(kit, 'throat-lens');
  kit.check(wide - narrow > 5, `the throat standpipe reads lower in the picture (${wide.toFixed(1)} against ${narrow.toFixed(1)} mm)`);
  await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.wide - row.narrow - (wide - narrow)) < 3, 'and the recorded difference is what the picture shows');
  kit.check((await kit.tableRows()) === 1, 'the reading goes into the table');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/The water was/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
