/** XI-PHY-B10 on a real driver: the swell is found on the meter, the level read from the scale lens. */
import { seeScale } from '../../../../shared/station/eyes.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('fork', 'f512');
  const level = async (L) => { const c = Math.round(L * 2) / 2; await kit.slider('coarse', c); await kit.slider('fine', Math.round((L - c) * 20) / 20); await kit.frames(1); };
  const heard = async () => Number((await kit.text('loudness')) ?? 0);
  for (const [mode, guess] of [['first', 16], ['second', 50]]) {
    await kit.option('mode', mode); await kit.action('strike');
    let best = [0, guess];
    for (let L = guess - 2; L <= guess + 2; L += 0.25) { await level(L); const h = await heard(); if (h > best[0]) best = [h, L]; }
    await level(best[1]); await kit.action('strike');
    const seen = await seeScale(kit, 'level-lens');
    await kit.action('record');
    const row = await kit.eval((s) => s.rows.at(-1));
    kit.check(Math.abs(row.L - seen) <= 0.15, `${mode}: the level noted (${row.L} cm) is the one in the picture (${seen.toFixed(2)} cm)`);
  }
  const a = await kit.eval((s) => s.analysis);
  kit.check((await kit.tableRows()) === 2 && Math.abs(a.v - 347.7) < 8, `the two lengths give ${a.v.toFixed(1)} m/s`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/sound travels at/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
