/** XI-PHY-ACT-A5 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('spring', '2');
  await kit.slider('angle', 45);
  await kit.action('fire'); await kit.eval((s) => s.advance(2.5));
  const seen = await seeScale(kit, 'tape-lens');
  const at = await kit.eval((s) => s.shots.at(-1).R * 100);
  kit.check(Math.abs(seen - at) < 0.6, `the tape through the lens (${seen.toFixed(1)} cm) shows where the ball marked the paper (${at.toFixed(1)} cm)`);
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the shot goes into the table');
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'and the same mark is not written twice');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/The springs gave/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the spring speeds');
}
