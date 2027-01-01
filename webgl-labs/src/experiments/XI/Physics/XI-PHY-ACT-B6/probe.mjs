/** XI-PHY-ACT-B6 on a real driver. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre');
  await kit.eval((s) => s.advance(9));
  await kit.action('note-zero');
  await kit.select('load', '300'); await kit.eval((s) => s.advance(9));
  const seen = await seeScale(kit, 'pointer-lens');
  const at = await kit.eval((s) => s.hidden.offset + s.y * 1000);
  kit.check(Math.abs(seen - at) < 0.05, `the pointer read from the picture (${seen.toFixed(2)} mm) is where the scale hangs (${at.toFixed(2)} mm)`);
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the load goes into the table');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/The scale had E/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the wood’s modulus');
}
