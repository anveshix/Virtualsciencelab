/** XI-PHY-A06 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('mirror', 'on');
  await kit.select('P', '120'); await kit.select('Q', '140');
  await kit.eval((s) => s.advance(3));
  await kit.action('tap'); await kit.eval((s) => s.advance(3));
  await kit.action('mark');
  const seen = await seeScale(kit, 'protractor');
  const marked = await kit.eval((s) => s.marks.alpha + s.marks.beta);
  kit.check(Math.abs(seen - marked) < 0.15, `the angle read off the protractor (${seen.toFixed(2)}°) is the angle between the marks (${marked.toFixed(2)}°)`);
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the setting goes into the table');
  await kit.action('weigh'); await kit.action('reveal'); await kit.frames(2);
  kit.check(/body weighed/.test((await kit.text('results')) ?? ''), 'asked, the bench tells what the body weighed');
}
