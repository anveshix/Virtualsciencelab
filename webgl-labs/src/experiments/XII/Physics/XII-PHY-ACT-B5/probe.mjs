/** XII-PHY-ACT-B5 on a real driver: darken the room, put the cursors on the dark fringes, read both, record, for two slits. */
import { mark } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('eye', 'centre'); await kit.option('room', 'dark'); await kit.option('ruler', '0.2');
  for (const slit of ['a010', 'a005']) {
    await kit.option('slit', slit); await kit.eval(mark, 'minima'); await kit.frames(2);
    await kit.action('record');
  }
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 2 && rows[1].w > rows[0].w * 1.7, `the narrower slit gave the wider pattern (${rows.map((r) => r.w).join(' mm, ')} mm)`);
  kit.check(Math.abs(rows[0].lam - 652) < 40, `and λ is near 650 nm (${rows[0].lam})`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/λ = 6/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the light');
}
