/** XII-CHE-A02 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.action('lower');
  for (let i = 0; i < 4; i += 1) { await kit.eval((s) => { for (let k = 0; k < 3; k += 1) { s.advance(300); s.freshWater(); } }); await kit.action('titrate'); await kit.action('record'); }
  const rows = await kit.eval((s) => s.rows);
  kit.check(rows.length === 4 && rows[3].insideMm < rows[0].insideMm / 3, `the concentration inside falls (${rows.map((r) => r.insideMm).join(', ')})`);
  kit.check(Math.abs((await kit.eval((s) => s.analysis.tau)) - 30) < 2, 'and the graph gives the time constant');
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/first order/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
