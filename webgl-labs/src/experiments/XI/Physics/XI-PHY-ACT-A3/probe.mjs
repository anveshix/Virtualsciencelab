/** XI-PHY-ACT-A3 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.select('dataset', 'springLoad');
  await kit.option('xscale', 'fill'); await kit.option('yscale', 'fill'); await kit.option('origin', 'free'); await kit.option('method', 'line'); await kit.option('bars', 'drawn');
  for (let i = 0; i < 6; i += 1) await kit.action('record');
  kit.check((await kit.tableRows()) === 6, 'six readings plotted one at a time');
  const best = await kit.eval((s) => { const p = s.rows.map((r) => ({ x: r.x / 20 + r.dx, y: r.y / 0.5 + r.dy })); const n = p.length; const sx = p.reduce((a, q) => a + q.x, 0); const sy = p.reduce((a, q) => a + q.y, 0); const m = (n * p.reduce((a, q) => a + q.x * q.y, 0) - sx * sy) / (n * p.reduce((a, q) => a + q.x * q.x, 0) - sx * sx); const c = (sy - m * sx) / n; return { left: c, right: c + m * 16 }; });
  await kit.slider('left', Math.max(0, Math.round(best.left * 20) / 20)); await kit.slider('right', Math.round(best.right * 20) / 20);
  await kit.action('take-slope'); await kit.frames(2);
  const slope = Number((await kit.text('res-slope')) ?? NaN);
  kit.check(Math.abs(slope - 0.0182) < 0.0008, `the slope off the ruled line (${slope}) matches the spring`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/came from/.test((await kit.text('results')) ?? ''), 'asked, the bench tells where the data came from');
}
