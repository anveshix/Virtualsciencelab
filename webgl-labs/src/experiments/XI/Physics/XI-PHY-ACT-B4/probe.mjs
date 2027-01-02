/** XI-PHY-ACT-B4 on a real driver. */
export default async function scenario(kit) {
  await kit.action('clear-notebook'); await kit.action('reset'); await kit.option('speed', '0'); await kit.option('eye', 'centre'); await kit.option('grease', 'clean'); await kit.option('tube', 't035');
  const put = async (z) => { const c = Math.round(Math.floor(z * 20) / 20 * 100) / 100; await kit.slider('coarse', c); await kit.slider('fine', Math.round((z - c) * 1000) / 1000); await kit.frames(1); };
  for (const conc of [0, 0.1]) {
    await kit.slider('conc', conc); await kit.action('wet'); await kit.eval((s) => s.advance(4));
    await put(await kit.eval((s) => Math.round((s.hidden.surface + s.h) * 1000) / 1000)); await kit.action('meniscus');
    await put(await kit.eval((s) => Math.round(s.hidden.surface * 1000) / 1000)); await kit.action('surface'); await kit.action('record');
  }
  const T = await kit.eval((s) => s.rows.map((r) => r.T));
  kit.check((await kit.tableRows()) === 2 && T[1] < T[0] - 25, `with detergent the surface tension falls from ${T[0]} to ${T[1]} mN/m`);
  await kit.action('reveal'); await kit.frames(2);
  kit.check(/surface tension of/.test((await kit.text('results')) ?? ''), 'asked, the bench tells the truth');
}
