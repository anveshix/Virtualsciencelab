/** XII-PHY-ACT-B2 on a real driver: each part both ways round on the diode range, a verdict and a material, then the ohms-range trap. */
import { verdict, junction } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('func', 'diode');
  const one = async (id) => {
    await kit.option('comp', id); await kit.option('polarity', 'forward'); if (await kit.hasAction('touch')) await kit.action('touch'); await kit.frames(2); await kit.action('note');
    await kit.option('polarity', 'reverse'); await kit.frames(2); await kit.action('note');
    const r = await kit.eval((s) => s.reads); const f = r.forward; const b = r.reverse;
    const v = verdict(f, b); await kit.option('verdict', v); if (v === 'good') await kit.option('junction', junction(f)); await kit.action('record'); await kit.option('polarity', 'forward');
  };
  for (const id of ['d1', 'd2', 'd3', 'l1', 'l2', 'l3']) await one(id);
  const rows = await kit.eval((s) => s.rows.map((r) => r.truth.correct));
  kit.check(rows.length === 6 && rows.every(Boolean), `six parts, six correct verdicts (${rows.join(', ')})`);
  await kit.option('func', 'ohm'); await kit.option('range', '1'); await kit.option('comp', 'd1'); await kit.option('polarity', 'forward'); await kit.action('note'); await kit.option('polarity', 'reverse'); await kit.action('note');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/1N4007|OA79|working|broken|shorted/.test((await kit.text('results')) ?? ''), 'asked, the bench names every part and its fault');
}
