/** XI-PHY-ACT-A6 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('gentle', 'gentle');
  await kit.slider('mark', 45);
  await kit.action('release'); await kit.eval((s) => s.advance(1.7));
  const seen = await seeScale(kit, 'top-lens');
  const top = await kit.eval((s) => s.top * 100 + s.seen);
  kit.check(Math.abs(seen - top) < 0.25, `the far scale through the lens (${seen.toFixed(1)} cm) shows where the ball turned (${top.toFixed(1)} cm)`);
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the release goes into the table');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/Rolling resistance/.test((await kit.text('results')) ?? ''), 'asked, the bench tells what took the energy');
}
