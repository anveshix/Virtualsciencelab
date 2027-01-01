/** XII-PHY-ACT-B7 on a real driver: pick the pair by arithmetic, seat it, focus the window, read, record; then a gap. */
import { focus } from './robot.mjs';

export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('ruler', '0.1');
  const run = async (a, b, gap) => {
    await kit.option('a', a); await kit.option('b', b); await kit.slider('gap', gap); await kit.action('seat');
    const v = await kit.eval(focus, 'a'); await kit.slider('v', v); await kit.frames(2); await kit.action('read'); await kit.action('record');
  };
  await kit.option('target', '8.57'); await run('c15', 'c20', 0);
  await kit.option('target', '6'); await run('c10', 'c15', 0);
  await kit.option('target', '20'); await run('c10', 'd20', 0);
  await kit.option('target', '8.57'); await run('c15', 'c20', 3);
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 4 && rows[3].F > rows[0].F + 0.2, `a gap weakens the pair (${rows.map((r) => r.F).join(', ')} cm)`);
  kit.check(Math.abs(rows[0].F - 8.57) < 0.6 && Math.abs(rows[2].F - 20) < 1.2, 'and the chosen pairs reach their targets');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/really/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth about the glass');
}
