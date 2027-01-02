/** The same run on a real driver for each preparation: add, work up, weigh, take the melting point, record. */
import { BEST } from './robot.mjs';

export default (id) => async function scenario(kit) {
  const plan = BEST[id];
  const run = (fn, ...args) => kit.eval(fn, ...args);
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre');
  await kit.option('bath', plan.bath); await run((s) => s.advance(480)); await kit.action('add1');
  await run((s, a) => s.advance(a[0] * 60), plan.min);
  if (plan.second) { await kit.action('add2'); await run((s) => s.advance(300)); await kit.option('bath', plan.second.bathAfter); await run((s, a) => s.advance(a[0] * 60), plan.second.min); }
  await kit.action('pour'); await kit.action('filter'); await run((s) => s.advance(2400)); await kit.action('weigh');
  await kit.action('load'); await kit.option('rate', 'fast'); await kit.action('heat');
  for (let i = 0; i < 200; i += 1) { const s = await run((st) => ({ capT: st.capT, onset: st.tube.onset })); if (s.capT >= s.onset - 14) break; await run((st) => st.advance(20)); }
  await kit.option('rate', 'slow');
  for (let i = 0; i < 400; i += 1) { const s = await run((st) => ({ capT: st.capT, onset: st.tube.onset })); if (s.capT >= s.onset + 0.15) break; await run((st) => st.advance(8)); }
  await kit.action('low');
  for (let i = 0; i < 400; i += 1) { const s = await run((st) => ({ capT: st.capT, end: st.tube.end })); if (s.capT >= s.end) break; await run((st) => st.advance(8)); }
  await kit.action('high'); await kit.action('heat'); await kit.action('record');
  const rows = await run((s) => s.rows);
  kit.check(rows.length === 1 && rows[0].yieldPct > 30 && rows[0].high > rows[0].low - 0.5, `a weighed, melted sample is recorded (${rows[0]?.yieldPct} %, ${rows[0]?.melts} °C)`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/melts at/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
};
