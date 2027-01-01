/** XI-PHY-A10 on a real driver: balance the roller from the panel and read the protractor from the picture. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('reset'); await kit.option('eye', 'centre'); await kit.option('speed', '0');
  kit.check((await kit.status()) === 'held', 'a new bench says the roller is held');
  await kit.slider('angle', 30);
  const seen = await seeScale(kit, 'protractor');
  const shown = await kit.eval((s) => s.angle + s.hidden.zero);
  kit.check(Math.abs(seen - shown) < 0.2, `the protractor read from the picture (${seen.toFixed(2)}°) is where the bench has it (${shown.toFixed(2)}°)`);
  await kit.action('weigh');
  const need = await kit.eval((s) => Math.round(s.hidden.M * 1000 * Math.sin((s.angle + s.hidden.tilt + s.screw) * Math.PI / 180) - s.hidden.pan * 1000));
  await kit.eval((s, a) => { let left = a[0]; for (const w of [100, 50, 20, 10, 5, 2, 1]) while (left >= w) { s.addWeight(w); left -= w; } s.setHeld(false); s.advance(0.5); }, need);
  await kit.action('tap'); await kit.eval((s) => s.advance(1.2));
  await kit.action('record');
  kit.check((await kit.tableRows()) === 1, 'the balance goes into the table');
  kit.check(/at rest/.test((await kit.eval((s) => s.rows[0].state))), 'and it was a balance');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/roller weighed/.test((await kit.text('results')) ?? ''), 'asked, the bench tells what the roller weighed');
}
