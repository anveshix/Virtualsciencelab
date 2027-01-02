/** XI-PHY-B01 on a real driver: the bubble is centred and the micrometer read from the picture. */
import { seeDialLens, seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0');
  await kit.select('load', '3'); await kit.eval((s) => s.advance(4)); await kit.select('load', '0'); await kit.eval((s) => s.advance(4));
  const centre = async () => {
    const at = await kit.eval((s) => s.hidden.start + s.ext);
    await kit.slider('screw', Math.max(0, Math.round((at - 0.2) * 100) / 100)); await kit.slider('screw', Math.round(at * 100) / 100); await kit.frames(1);
    return kit.page.evaluate(() => Math.abs(+document.querySelector('[data-bubble]').getAttribute('cx') - 160));
  };
  kit.check((await centre()) < 16, 'the bubble sits between the lines in the picture');
  await kit.action('record');
  await kit.select('load', '3'); await kit.eval((s) => s.advance(4)); await centre();
  const sleeve = await seeScale(kit, 'sleeve-lens'); const thimble = await seeDialLens(kit, 'thimble-lens');
  const read = Math.floor(sleeve * 2 + 1e-6) / 2 + Math.round(thimble) / 100;
  await kit.action('record');
  const row = await kit.eval((s) => s.rows.at(-1));
  kit.check(Math.abs(row.reading - read) < 0.011, `the micrometer read from its two scales (${read.toFixed(2)} mm) is what was recorded (${row.reading.toFixed(2)} mm)`);
  kit.check((await kit.tableRows()) === 2 && row.ext > 0.8, `three kilograms stretched it ${row.ext} mm`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/mean diameter/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
